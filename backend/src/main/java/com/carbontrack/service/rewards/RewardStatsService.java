package com.carbontrack.service.rewards;

import com.carbontrack.entity.EmissionFactor;
import com.carbontrack.entity.GoalStatus;
import com.carbontrack.entity.UserBadge;
import com.carbontrack.repository.ActivityLogRepository;
import com.carbontrack.repository.EmissionFactorRepository;
import com.carbontrack.repository.GoalRepository;
import com.carbontrack.repository.UserBadgeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Computes reward statistics (points inputs, streaks, carbon avoided) from raw activity data.
 * Stateless and side-effect free, so every screen and email shows the same numbers.
 */
@Service
public class RewardStatsService {

    /** Lower bound used for "all time" windows. */
    public static final LocalDateTime BEGINNING = LocalDateTime.of(2000, 1, 1, 0, 0);

    private final ActivityLogRepository activityLogRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final GoalRepository goalRepository;
    private final UserBadgeRepository userBadgeRepository;

    public RewardStatsService(ActivityLogRepository activityLogRepository,
                              EmissionFactorRepository emissionFactorRepository,
                              GoalRepository goalRepository,
                              UserBadgeRepository userBadgeRepository) {
        this.activityLogRepository = activityLogRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.goalRepository = goalRepository;
        this.userBadgeRepository = userBadgeRepository;
    }

    public static LocalDateTime farFuture() {
        return LocalDateTime.now().plusDays(1);
    }

    /** activityType → kg CO2e per unit, using the live factor table with seed values as fallback. */
    @Transactional(readOnly = true)
    public Map<String, Double> factorMap() {
        Map<String, Double> factors = new HashMap<>(RewardRules.FALLBACK_FACTORS);
        for (EmissionFactor f : emissionFactorRepository.findAll()) {
            factors.put(f.getActivityType(), f.getKgCo2ePerUnit());
        }
        return factors;
    }

    /** CO2e avoided for {@code quantity} units of {@code activityType} compared with its usual alternative. */
    public static double avoidedFor(String activityType, double quantity, Map<String, Double> factors) {
        String reference = RewardRules.REFERENCE_ACTIVITY.get(activityType);
        if (reference == null) {
            return 0.0;
        }
        Double refFactor = factors.get(reference);
        Double ownFactor = factors.get(activityType);
        if (refFactor == null || ownFactor == null) {
            return 0.0;
        }
        return Math.max(0.0, quantity * (refFactor - ownFactor));
    }

    @Transactional(readOnly = true)
    public WindowStats window(Long userId, LocalDateTime start, LocalDateTime end) {
        Map<String, Double> factors = factorMap();
        List<Object[]> rows = activityLogRepository.sumQuantityByActivityType(userId, start, end);

        int activities = 0;
        int greenTrips = 0;
        int plantMeals = 0;
        double avoided = 0.0;
        for (Object[] row : rows) {
            String type = (String) row[0];
            double quantity = ((Number) row[1]).doubleValue();
            int count = ((Number) row[2]).intValue();
            activities += count;
            if (RewardRules.GREEN_TRIP_TYPES.contains(type)) {
                greenTrips += count;
            }
            if (RewardRules.PLANT_MEAL_TYPES.contains(type)) {
                plantMeals += (int) Math.round(quantity);
            }
            avoided += avoidedFor(type, quantity, factors);
        }

        int activeDays = distinctDays(activityLogRepository.findLogTimestamps(userId, start, end)).size();
        Double co2 = activityLogRepository.sumCo2eByUserIdAndDateRange(userId, start, end);

        return new WindowStats(activities, activeDays, greenTrips, plantMeals,
                round2(avoided), round2(co2 != null ? co2 : 0.0));
    }

    @Transactional(readOnly = true)
    public UserRewardStats statsFor(Long userId) {
        LocalDateTime end = farFuture();
        WindowStats all = window(userId, BEGINNING, end);

        Set<LocalDate> days = distinctDays(activityLogRepository.findLogTimestamps(userId, BEGINNING, end));
        int[] streaks = streaks(days, LocalDate.now());

        int goalsCompleted = goalRepository.findByUserIdAndStatus(userId, GoalStatus.COMPLETED).size();
        List<UserBadge> badges = userBadgeRepository.findByUserIdWithBadge(userId);
        int badgePoints = badges.stream()
                .mapToInt(ub -> ub.getBadge().getPoints() != null ? ub.getBadge().getPoints() : 0)
                .sum();

        return new UserRewardStats(
                all.activities(),
                all.activeDays(),
                streaks[0],
                streaks[1],
                all.greenTrips(),
                all.plantBasedMeals(),
                all.carbonAvoidedKg(),
                all.co2eKg(),
                goalsCompleted,
                badges.size(),
                badgePoints
        );
    }

    public static Set<LocalDate> distinctDays(Collection<LocalDateTime> timestamps) {
        return timestamps.stream()
                .filter(Objects::nonNull)
                .map(LocalDateTime::toLocalDate)
                .collect(Collectors.toCollection(HashSet::new));
    }

    /**
     * Returns {currentStreak, longestStreak}. The current streak stays alive until the end of
     * today, so a user who logged yesterday but not yet today still has their streak.
     */
    public static int[] streaks(Set<LocalDate> days, LocalDate today) {
        if (days.isEmpty()) {
            return new int[]{0, 0};
        }

        LocalDate cursor = days.contains(today) ? today : today.minusDays(1);
        int current = 0;
        while (days.contains(cursor)) {
            current++;
            cursor = cursor.minusDays(1);
        }

        List<LocalDate> sorted = new ArrayList<>(days);
        Collections.sort(sorted);
        int longest = 1;
        int run = 1;
        for (int i = 1; i < sorted.size(); i++) {
            if (sorted.get(i - 1).plusDays(1).equals(sorted.get(i))) {
                run++;
                longest = Math.max(longest, run);
            } else {
                run = 1;
            }
        }
        return new int[]{current, Math.max(longest, current)};
    }

    public static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
