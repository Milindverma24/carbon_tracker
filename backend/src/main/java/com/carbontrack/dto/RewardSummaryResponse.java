package com.carbontrack.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RewardSummaryResponse {
    private int points;

    private int levelIndex;
    private String levelName;
    private int levelMinPoints;
    /** Null when the user is at the top level. */
    private String nextLevelName;
    private Integer nextLevelPoints;
    /** 0–100 progress from the current level floor to the next level. */
    private double levelProgress;

    private int currentStreak;
    private int longestStreak;
    private int activeDays;
    private int totalActivities;
    private int greenTrips;
    private int plantBasedMeals;
    private double carbonAvoidedKg;
    private double totalCo2eKg;
    private int goalsCompleted;
    private int badgesEarned;
    private int badgesTotal;

    /** consistency, lowCarbonChoices, goals, badges → points. */
    private Map<String, Integer> pointsBreakdown;

    private List<Challenge> weeklyChallenges;
    private List<BadgeResponse> nextBadges;
    private List<BadgeResponse> recentBadges;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Challenge {
        private String key;
        private String title;
        private String description;
        private int current;
        private int target;
        private boolean completed;
    }
}
