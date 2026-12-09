package com.studyspace.controller;

import com.studyspace.common.Result;
import com.studyspace.service.StatisticsService;
import com.studyspace.vo.AdminStatisticsVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/statistics")
@RequiredArgsConstructor
public class StatisticsController {
    private final StatisticsService statisticsService;
    @GetMapping
    public Result<AdminStatisticsVO> get(@RequestParam(defaultValue = "30") int days) {
        return Result.success(statisticsService.get(days));
    }
}
