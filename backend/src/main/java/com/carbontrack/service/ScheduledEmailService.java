package com.carbontrack.service;

import com.carbontrack.dto.WeeklyDigest;
import com.carbontrack.entity.ActivityCategory;
import com.carbontrack.entity.Goal;
import com.carbontrack.entity.GoalStatus;
import com.carbontrack.entity.User;
import com.carbontrack.repository.ActivityLogRepository;
import com.carbontrack.repository.GoalRepository;
import com.carbontrack.repository.UserBadgeRepository;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.service.rewards.RewardProcessor;
import com.carbontrack.service.rewards.RewardStatsService;
import com.carbontrack.service.rewards.UserRewardStats;
import com.carbontrack.service.rewards.WindowStats;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Scheduled jobs: streak reminders, the Sunday digest and nightly goal evaluation.
 * Times use app.scheduling.zone (default Asia/Kolkata) rather than the server's UTC clock.
 */
@Service
@Slf4j
public class ScheduledEmailService {

    private static final Map<ActivityCategory, String> TIPS = Map.of(
            ActivityCategory.TRANSPORT, "Swapping two car trips a week for the bus or train usually cuts transport emissions by a quarter.",
            ActivityCategory.ELECTRICITY, "Air conditioning set to 24–26 °C instead of 18–20 °C can use around a fifth less power.",
            ActivityCategory.FOOD, "A meat meal is roughly six times the footprint of a vegan one – one swap a day adds up fast.",
            ActivityCategory.SHOPPING, "Electronics and furniture carry most of their footprint before you buy them – repair or buy refurbished first."
    );

    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final GoalRepository goalRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final EmailService emailService;
    private final RewardStatsService rewardStatsService;
    private final RewardProcessor rewardProcessor;

    public ScheduledEmailService(UserRepository userRepository,
                                 ActivityLogRepository activityLogRepository,
                                 GoalRepository goalRepository,
                                 UserBadgeRepository userBadgeRepository,
                                 EmailService emailService,
                                 RewardStatsService rewardStatsService,
                                 RewardProcessor rewardProcessor) {
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.goalRepository = goalRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.emailService = emailService;
        this.rewardStatsService = rewardStatsService;
        this.rewardProcessor = rewardProcessor;
    }

    /** 6 PM: remind people who logged yesterday but not yet today. */
    @Scheduled(cron = "0 0 18 * * *", zone = "${app.scheduling.zone:Asia/Kolkata}")
    public void sendDailyStreakWarnings() {
        LocalDate today = LocalDate.now();
        Set<Long> loggedYesterday = new HashSet<>(activityLogRepository.findDistinctUserIdsWithLogsBetween(
                today.minusDays(1).atStartOfDay(), today.minusDays(1).atTime(LocalTime.MAX)));
        Set<Long> loggedToday = new HashSet<>(activityLogRepository.findDistinctUserIdsWithLogsBetween(
                today.atStartOfDay(), today.atTime(LocalTime.MAX)));
        loggedYesterday.removeAll(loggedToday);
        if (loggedYesterday.isEmpty()) {
            return;
        }

        int sent = 0;
        for (User user : userRepository.findAllById(loggedYesterday)) {
            if (!Boolean.TRUE.equals(user.getEnabled()) || !user.wantsEmailNotifications()) {
                continue;
            }
            try {
                int streak = rewardStatsService.statsFor(user.getId()).currentStreak();
                // A single day isn't really a streak yet – don't nag
                if (streak >= 2) {
                    emailService.sendStreakWarningEmail(user, streak);
                    sent++;
                }
            } catch (Exception e) {
                log.error("Streak reminder failed for user {}: {}", user.getId(), e.getMessage());
            }
        }
        log.info("Streak reminders queued: {}", sent);
    }

    /** Sunday 6 PM: weekly summary for everyone who logged in the last two weeks. */
    @Scheduled(cron = "0 0 18 * * SUN", zone = "${app.scheduling.zone:Asia/Kolkata}")
    public void sendWeeklyDigests() {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime weekStart = LocalDate.now().minusDays(6).atStartOfDay();
        LocalDateTime lastWeekStart = weekStart.minusDays(7);

        List<Long> recentUserIds = activityLogRepository.findDistinctUserIdsWithLogsBetween(lastWeekStart, now);
        int sent = 0;
        for (User user : userRepository.findAllById(recentUserIds)) {
            if (!Boolean.TRUE.equals(user.getEnabled()) || !user.wantsEmailNotifications()) {
                continue;
            }
            try {
                emailService.sendWeeklyDigestEmail(user, buildDigest(user.getId(), weekStart, lastWeekStart));
                sent++;
            } catch (Exception e) {
                log.error("Weekly digest failed for user {}: {}", user.getId(), e.getMessage());
            }
        }
        log.info("Weekly digests queued: {}", sent);
    }

    /** 00:20: close out goals whose period ended, even for users who stopped logging. */
    @Scheduled(cron = "0 20 0 * * *", zone = "${app.scheduling.zone:Asia/Kolkata}")
    public void evaluateGoals() {
        Set<Long> userIds = goalRepository.findByStatus(GoalStatus.ACTIVE).stream()
                .map(Goal::getUser)
                .map(User::getId)
                .collect(Collectors.toSet());
        for (Long userId : userIds) {
            try {
                rewardProcessor.process(userId);
            } catch (Exception e) {
                log.error("Goal evaluation failed for user {}: {}", userId, e.getMessage());
            }
        }
        log.info("Evaluated goals for {} users", userIds.size());
    }

    WeeklyDigest buildDigest(Long userId, LocalDateTime weekStart, LocalDateTime lastWeekStart) {
        WindowStats week = rewardStatsService.window(userId, weekStart, RewardStatsService.farFuture());
        Double lastWeekCo2 = activityLogRepository.sumCo2eByUserIdAndDateRange(userId, lastWeekStart, weekStart.minusNanos(1));
        UserRewardStats stats = rewardStatsService.statsFor(userId);

        ActivityCategory topCategory = null;
        double topValue = 0;
        for (Object[] row : activityLogRepository.sumCo2eByCategory(userId, weekStart)) {
            double value = ((Number) row[1]).doubleValue();
            if (value > topValue) {
                topValue = value;
                topCategory = (ActivityCategory) row[0];
            }
        }

        List<String> newBadges = userBadgeRepository.findByUserIdAwardedSince(userId, weekStart).stream()
                .map(ub -> ub.getBadge().getName())
                .collect(Collectors.toList());

        return new WeeklyDigest(
                week.co2eKg(),
                lastWeekCo2 != null ? RewardStatsService.round2(lastWeekCo2) : 0.0,
                week.carbonAvoidedKg(),
                week.activeDays(),
                stats.currentStreak(),
                stats.points(),
                stats.level().name(),
                topCategory != null ? topCategory.name() : null,
                newBadges,
                topCategory != null ? TIPS.get(topCategory) : null
        );
    }
}
