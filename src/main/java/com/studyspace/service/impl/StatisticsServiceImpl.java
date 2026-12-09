package com.studyspace.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.studyspace.common.BusinessException;
import com.studyspace.common.ResultCode;
import com.studyspace.entity.*;
import com.studyspace.mapper.*;
import com.studyspace.service.StatisticsService;
import com.studyspace.vo.AdminStatisticsVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

@Service @RequiredArgsConstructor
public class StatisticsServiceImpl implements StatisticsService {
    private final BookingMapper bookingMapper;
    private final ViolationMapper violationMapper;
    private final SeatMapper seatMapper;
    private final RoomMapper roomMapper;

    @Override public AdminStatisticsVO get(int days) {
        if (days < 1 || days > 90) throw new BusinessException(ResultCode.PARAM_ERROR, "days 范围应为 1-90");
        LocalDate today = LocalDate.now(), from = today.minusDays(days - 1L);
        List<Booking> bookings = bookingMapper.selectList(new LambdaQueryWrapper<>());
        List<Violation> violations = violationMapper.selectList(new LambdaQueryWrapper<>());
        List<Room> rooms = roomMapper.selectList(new LambdaQueryWrapper<>());
        List<Seat> seats = seatMapper.selectList(new LambdaQueryWrapper<>());
        List<Booking> window = bookings.stream().filter(b -> b.getStartTime() != null && !b.getStartTime().toLocalDate().isBefore(from) && !b.getStartTime().toLocalDate().isAfter(today)).toList();
        long checked = bookings.stream().filter(b -> Set.of("CHECKED_IN", "COMPLETED").contains(b.getStatus())).count();
        Map<String,Object> overview = new LinkedHashMap<>();
        overview.put("totalBookings", bookings.size());
        // 签到率口径：实际已签到或已完成状态的预约数 / 全部预约数；取消和未签到违约均不计入分子。
        overview.put("checkInRate", rate(checked, bookings.size()));
        overview.put("cancelRate", rate(bookings.stream().filter(b -> "CANCELLED".equals(b.getStatus())).count(), bookings.size()));
        overview.put("violationCount", violations.size());
        overview.put("avgDailyBookings", round((double)window.size() / days));
        Map<LocalDate,List<Booking>> byDate = window.stream().collect(Collectors.groupingBy(b -> b.getStartTime().toLocalDate()));
        List<Map<String,Object>> trend = new ArrayList<>();
        for (int i=0;i<days;i++) { LocalDate d=from.plusDays(i); List<Booking> values=byDate.getOrDefault(d,List.of()); trend.add(row("date",d.toString(),"bookings",values.size(),"checkIns",values.stream().filter(b->Set.of("CHECKED_IN","COMPLETED").contains(b.getStatus())).count())); }
        List<Map<String,Object>> utilization = new ArrayList<>();
        for (Room room:rooms) {
            long count=window.stream().filter(b -> { Seat s=seats.stream().filter(x -> Objects.equals(x.getId(),b.getSeatId())).findFirst().orElse(null); return s!=null && Objects.equals(s.getRoomId(),room.getId()); }).count();
            long seatCount=seats.stream().filter(s->Objects.equals(s.getRoomId(),room.getId()) && !"DISABLED".equals(s.getStatus())).count();
            // 利用率口径：近 N 天预约单数 / (非停用座位数 × N)，每个预约单计作一个座位日使用量。
            utilization.add(row("roomId",room.getId(),"roomName",room.getName(),"bookingCount",count,"seatCount",seatCount,"utilizationRate",rate(count,seatCount*days)));
        }
        Map<Integer,Long> hours=window.stream().collect(Collectors.groupingBy(b->b.getStartTime().getHour(),Collectors.counting()));
        List<Map<String,Object>> peak=new ArrayList<>(); for(int h=0;h<24;h++) peak.add(row("hour",h,"count",hours.getOrDefault(h,0L)));
        AdminStatisticsVO result=new AdminStatisticsVO(); result.setOverview(overview); result.setDailyTrend(trend); result.setRoomUtilization(utilization); result.setPeakHours(peak); return result;
    }
    private double rate(long a,long b){return b==0?0:round(a*100.0/b);} private double round(double x){return Math.round(x*10.0)/10.0;}
    private Map<String,Object> row(Object... kv){Map<String,Object> m=new LinkedHashMap<>();for(int i=0;i<kv.length;i+=2)m.put((String)kv[i],kv[i+1]);return m;}
}
