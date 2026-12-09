package com.studyspace.vo;

import lombok.Data;
import java.util.List;

@Data
public class RecommendedSeatVO {
    private Long id;
    private String seatNo;
    private Integer rowNo;
    private Integer colNo;
    private String seatType;
    private double score;
    private List<String> reasons;
}
