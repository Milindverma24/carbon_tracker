package com.carbontrack.service.rewards;

/**
 * Everything the reward system knows about a user, computed from their activity history.
 */
public record UserRewardStats(
        int totalActivities,
        int activeDays,
        int currentStreak,
        int longestStreak,
        int greenTrips,
        int plantBasedMeals,
        double carbonAvoidedKg,
        double totalCo2eKg,
        int goalsCompleted,
        int badgesEarned,
        int badgePoints
) {

    public int points() {
        return RewardRules.points(activeDays, carbonAvoidedKg, goalsCompleted, badgePoints);
    }

    public RewardRules.Level level() {
        return RewardRules.levelFor(points());
    }
}
