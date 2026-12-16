package com.carbontrack.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeaderboardResponse {
    private Long userId;
    /** Masked for everyone except the current user. */
    private String username;
    private int rank;
    private int points;
    private String levelName;
    private double carbonAvoidedKg;
    private int activeDays;
    private int badgesCount;
    private boolean currentUser;
}
