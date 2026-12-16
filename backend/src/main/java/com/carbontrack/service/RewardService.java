package com.carbontrack.service;

import com.carbontrack.dto.BadgeResponse;
import com.carbontrack.dto.RewardSummaryResponse;
import com.carbontrack.service.rewards.RewardRules;
import com.carbontrack.service.rewards.RewardStatsService;
import com.carbontrack.service.rewards.UserRewardStats;
import com.carbontrack.service.rewards.WindowStats;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class RewardService {

    private final RewardStatsService rewardStatsService;
    private final BadgeService badgeService;

    public RewardService(RewardStatsService rewardStatsService, BadgeService badgeService) {
        this.rewardStatsService = rewardStatsService;
        this.badgeService = badgeService;
    }

    @Transactional(readOnly = true)
    public RewardSummaryResponse getSummary(Long userId) {
        UserRewardStats stats = rewardStatsService.statsFor(userId);
        List<BadgeResponse> badges = badgeService.getBadgesForUser(userId, stats);

        int points = stats.points();
        RewardRules.Level level = RewardRules.levelFor(points);
        RewardRules.Level next = RewardRules.nextLevel(level);
        double levelProgress = 100.0;
        if (next != null) {
            levelProgress = (points - level.minPoints()) * 100.0 / (next.minPoints() - level.minPoints());
        }

        Map<String, Integer> breakdown = new LinkedHashMap<>();
        breakdown.put("consistency", stats.activeDays() * RewardRules.POINTS_PER_ACTIVE_DAY);
        breakdown.put("lowCarbonChoices", (int) Math.round(stats.carbonAvoidedKg() * RewardRules.POINTS_PER_KG_AVOIDED));
        breakdown.put("goals", stats.goalsCompleted() * RewardRules.POINTS_PER_GOAL_COMPLETED);
        breakdown.put("badges", stats.badgePoints());

        // Closest locked badges first, so the UI can show "what to go for next"
        List<BadgeResponse> nextBadges = badges.stream()
                .filter(b -> !b.isAwarded())
                .sorted(Comparator.comparingDouble((BadgeResponse b) ->
                        b.getThreshold() > 0 ? -(b.getProgress() != null ? b.getProgress() : 0) / b.getThreshold() : 0))
                .limit(3)
                .collect(Collectors.toList());

        List<BadgeResponse> recentBadges = badges.stream()
                .filter(BadgeResponse::isAwarded)
                .sorted(Comparator.comparing(BadgeResponse::getAwardedAt).reversed())
                .limit(3)
                .collect(Collectors.toList());

        return RewardSummaryResponse.builder()
                .points(points)
                .levelIndex(level.index())
                .levelName(level.name())
                .levelMinPoints(level.minPoints())
                .nextLevelName(next != null ? next.name() : null)
                .nextLevelPoints(next != null ? next.minPoints() : null)
                .levelProgress(RewardStatsService.round2(Math.min(100.0, levelProgress)))
                .currentStreak(stats.currentStreak())
                .longestStreak(stats.longestStreak())
                .activeDays(stats.activeDays())
                .totalActivities(stats.totalActivities())
                .greenTrips(stats.greenTrips())
                .plantBasedMeals(stats.plantBasedMeals())
                .carbonAvoidedKg(stats.carbonAvoidedKg())
                .totalCo2eKg(stats.totalCo2eKg())
                .goalsCompleted(stats.goalsCompleted())
                .badgesEarned(stats.badgesEarned())
                .badgesTotal(badges.size())
                .pointsBreakdown(breakdown)
                .weeklyChallenges(weeklyChallenges(userId))
                .nextBadges(nextBadges)
                .recentBadges(recentBadges)
                .build();
    }

    /** Challenges reset every Monday. */
    private List<RewardSummaryResponse.Challenge> weeklyChallenges(Long userId) {
        LocalDateTime weekStart = LocalDate.now().with(DayOfWeek.MONDAY).atStartOfDay();
        WindowStats week = rewardStatsService.window(userId, weekStart, RewardStatsService.farFuture());
        return List.of(
                challenge("log-5-days", "Show up five days", "Log at least one activity on 5 days this week",
                        week.activeDays(), 5),
                challenge("green-trips", "Leave the car", "Make 3 trips by bus, train or electric car",
                        week.greenTrips(), 3),
                challenge("plant-meals", "Plant-forward week", "Eat 5 vegetarian or vegan meals",
                        week.plantBasedMeals(), 5)
        );
    }

    private static RewardSummaryResponse.Challenge challenge(String key, String title, String description,
                                                             int current, int target) {
        return RewardSummaryResponse.Challenge.builder()
                .key(key)
                .title(title)
                .description(description)
                .current(Math.min(current, target))
                .target(target)
                .completed(current >= target)
                .build();
    }
}
