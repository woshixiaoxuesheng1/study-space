package com.studyspace.vo;

import lombok.Data;
import java.util.List;
import java.util.Map;

@Data
public class AdminStatisticsVO {
    private Map<String, Object> overview;
    private List<Map<String, Object>> dailyTrend;
    private List<Map<String, Object>> roomUtilization;
    private List<Map<String, Object>> peakHours;
}
