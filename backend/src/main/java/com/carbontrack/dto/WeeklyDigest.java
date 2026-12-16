package com.carbontrack.dto;

import java.util.List;

/**
 * Numbers shown in the Sunday digest email. All CO2e values are in kg.
 */
public record WeeklyDigest(
        double co2ThisWeek,
        double co2LastWeek,
        double carbonAvoided,
        int activeDays,
        int currentStreak,
        int points,
        String levelName,
        String topCategory,
        List<String> newBadges,
        String tip
) {
}
