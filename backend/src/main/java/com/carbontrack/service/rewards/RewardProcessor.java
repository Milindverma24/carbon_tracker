package com.carbontrack.service.rewards;

import com.carbontrack.entity.Badge;
import com.carbontrack.entity.User;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.service.BadgeService;
import com.carbontrack.service.EmailService;
import com.carbontrack.service.GoalService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Re-evaluates a user's goals and badges in the right order (goals first, because completing a
 * goal can unlock a badge) and emails the user about anything newly earned.
 *
 * <p>Runs are serialised per user so two activities logged in quick succession can't award the
 * same badge twice.
 */
@Component
@Slf4j
public class RewardProcessor {

    private final ConcurrentHashMap<Long, Object> userLocks = new ConcurrentHashMap<>();

    private final GoalService goalService;
    private final BadgeService badgeService;
    private final RewardStatsService rewardStatsService;
    private final EmailService emailService;
    private final UserRepository userRepository;

    public RewardProcessor(GoalService goalService,
                           @Lazy BadgeService badgeService,
                           RewardStatsService rewardStatsService,
                           @Lazy EmailService emailService,
                           UserRepository userRepository) {
        this.goalService = goalService;
        this.badgeService = badgeService;
        this.rewardStatsService = rewardStatsService;
        this.emailService = emailService;
        this.userRepository = userRepository;
    }

    public List<Badge> process(Long userId) {
        Object lock = userLocks.computeIfAbsent(userId, id -> new Object());
        List<Badge> newlyAwarded;
        synchronized (lock) {
            goalService.checkAndUpdateGoalsProgress(userId);
            newlyAwarded = badgeService.checkForAndAwardBadges(userId);
        }

        if (!newlyAwarded.isEmpty()) {
            User user = userRepository.findById(userId).orElse(null);
            if (user != null && user.wantsEmailNotifications()) {
                UserRewardStats stats = rewardStatsService.statsFor(userId);
                emailService.sendBadgeUnlockedEmail(user, newlyAwarded, stats.points(), stats.level().name());
            }
        }
        return newlyAwarded;
    }
}
