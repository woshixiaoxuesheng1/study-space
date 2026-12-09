package com.studyspace;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.studyspace.common.BusinessException;
import com.studyspace.common.ResultCode;
import com.studyspace.dto.CreateBookingRequest;
import com.studyspace.entity.Booking;
import com.studyspace.entity.Room;
import com.studyspace.entity.Seat;
import com.studyspace.entity.User;
import com.studyspace.mapper.BookingMapper;
import com.studyspace.mapper.RoomMapper;
import com.studyspace.mapper.SeatMapper;
import com.studyspace.mapper.UserMapper;
import com.studyspace.service.BookingService;
import com.studyspace.vo.BookingVO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class ConcurrentBookingTest {

    private static final int CONCURRENCY = 12;
    private static final String PASSWORD_HASH_PLACEHOLDER = "$2a$10$test-placeholder-hash";

    @Autowired private BookingService bookingService;
    @Autowired private UserMapper userMapper;
    @Autowired private RoomMapper roomMapper;
    @Autowired private SeatMapper seatMapper;
    @Autowired private BookingMapper bookingMapper;
    @Autowired private JdbcTemplate jdbcTemplate;

    private final List<Long> userIds = new ArrayList<>();
    private String suffix;
    private Long roomId;
    private Long seatId;
    private LocalDateTime startTime;
    private LocalDateTime endTime;

    @BeforeEach
    void createFixture() {
        suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);

        Room room = new Room();
        room.setName("并发测试自习室-" + suffix);
        room.setBuilding("并发测试楼-" + suffix);
        room.setFloor(1);
        room.setOpenTime(LocalTime.of(7, 0));
        room.setCloseTime(LocalTime.of(23, 0));
        room.setSeatCount(1);
        room.setStatus("OPEN");
        room.setDeleted(0);
        roomMapper.insert(room);
        roomId = room.getId();

        Seat seat = new Seat();
        seat.setRoomId(roomId);
        seat.setSeatNo("A01");
        seat.setRowNo(1);
        seat.setColNo(1);
        seat.setSeatType("NORMAL");
        seat.setStatus("FREE");
        seat.setDeleted(0);
        seatMapper.insert(seat);
        seatId = seat.getId();

        for (int i = 0; i < CONCURRENCY; i++) {
            User user = new User();
            user.setStudentNo("CT" + suffix + String.format("%02d", i));
            user.setPassword(PASSWORD_HASH_PLACEHOLDER);
            user.setNickname("并发测试用户" + i + "-" + suffix);
            user.setRole("STUDENT");
            user.setCreditScore(100);
            user.setStatus(1);
            userMapper.insert(user);
            userIds.add(user.getId());
        }

        LocalDate tomorrow = LocalDate.now().plusDays(1);
        startTime = LocalDateTime.of(tomorrow, LocalTime.of(9, 0));
        endTime = LocalDateTime.of(tomorrow, LocalTime.of(11, 0));
    }

    @AfterEach
    void cleanFixture() {
        if (userIds.isEmpty() && roomId == null) return;

        if (!userIds.isEmpty()) {
            String placeholders = userIds.stream().map(id -> "?").collect(Collectors.joining(","));
            Object[] ids = userIds.toArray();
            jdbcTemplate.update("DELETE FROM notification WHERE user_id IN (" + placeholders + ")", ids);
            jdbcTemplate.update("DELETE FROM violation WHERE user_id IN (" + placeholders + ")", ids);
        }
        if (seatId != null) {
            bookingMapper.delete(new LambdaQueryWrapper<Booking>().eq(Booking::getSeatId, seatId));
            seatMapper.deleteById(seatId);
        }
        userIds.forEach(userMapper::deleteById);
        if (roomId != null) roomMapper.deleteById(roomId);
    }

    @Test
    void onlyOneConcurrentRequestCanBookTheSameSeatAndTime() throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(CONCURRENCY);
        CountDownLatch ready = new CountDownLatch(CONCURRENCY);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successes = new AtomicInteger();
        List<Future<AttemptResult>> futures = new ArrayList<>();

        try {
            for (Long userId : userIds) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    if (!start.await(10, TimeUnit.SECONDS)) {
                        throw new IllegalStateException("Timed out waiting for concurrent start");
                    }
                    CreateBookingRequest request = new CreateBookingRequest();
                    request.setSeatId(seatId);
                    request.setStartTime(startTime);
                    request.setEndTime(endTime);
                    try {
                        BookingVO created = bookingService.create(userId, request);
                        assertNotNull(created);
                        successes.incrementAndGet();
                        return new AttemptResult(null);
                    } catch (BusinessException exception) {
                        return new AttemptResult(exception);
                    }
                }));
            }

            assertTrue(ready.await(10, TimeUnit.SECONDS), "All worker threads must be ready before release");
            start.countDown();
            List<BusinessException> failures = new ArrayList<>();
            for (Future<AttemptResult> future : futures) {
                AttemptResult result = future.get(60, TimeUnit.SECONDS);
                if (result.failure() != null) failures.add(result.failure());
            }

            Map<String, Long> failureTypes = failures.stream().collect(Collectors.groupingBy(
                    failure -> failure.getClass().getSimpleName() + "(" + failure.getCode() + ")",
                    Collectors.counting()));
            System.out.println("Concurrent booking summary: concurrency=" + CONCURRENCY
                    + ", successes=" + successes.get()
                    + ", failures=" + failures.size()
                    + ", failureTypes=" + failureTypes);

            assertEquals(1, successes.get(), "Exactly one request should succeed");
            assertEquals(CONCURRENCY - 1, failures.size(), "All other requests should fail with BusinessException");
            failures.forEach(failure -> assertEquals(ResultCode.SEAT_ALREADY_BOOKED.getCode(), failure.getCode(),
                    "Concurrent losers must fail with SEAT_ALREADY_BOOKED"));

            long activeBookings = bookingMapper.selectCount(new LambdaQueryWrapper<Booking>()
                    .eq(Booking::getSeatId, seatId)
                    .eq(Booking::getStartTime, startTime)
                    .eq(Booking::getEndTime, endTime)
                    .in(Booking::getStatus, "PENDING_CHECKIN", "CHECKED_IN"));
            assertEquals(1L, activeBookings, "Database should contain exactly one active booking for the slot");
        } finally {
            start.countDown();
            executor.shutdownNow();
            executor.awaitTermination(10, TimeUnit.SECONDS);
        }
    }

    private record AttemptResult(BusinessException failure) {}
}
