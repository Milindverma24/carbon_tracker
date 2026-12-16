package com.carbontrack.service.rewards;

/**
 * Activity numbers for one user inside a time window (e.g. this week).
 */
public record WindowStats(
        int activities,
        int activeDays,
        int greenTrips,
        int plantBasedMeals,
        double carbonAvoidedKg,
        double co2eKg
) {
}
