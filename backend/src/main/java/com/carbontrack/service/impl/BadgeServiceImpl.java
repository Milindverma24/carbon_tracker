package com.carbontrack.service.impl;

import com.carbontrack.dto.BadgeResponse;
import com.carbontrack.entity.Badge;
import com.carbontrack.entity.BadgeTriggerType;
import com.carbontrack.entity.UserBadge;
import com.carbontrack.repository.BadgeRepository;
import com.carbontrack.repository.UserBadgeRepository;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.BadgeService;
import com.carbontrack.service.rewards.RewardStatsService;
import com.carbontrack.service.rewards.UserRewardStats;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Slf4j
@Lazy
public class BadgeServiceImpl implements BadgeService {

    private final BadgeRepository badgeRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final UserRepository userRepository;
    private final RewardStatsService rewardStatsService;

    public BadgeServiceImpl(BadgeRepository badgeRepository,
                            UserBadgeRepository userBadgeRepository,
                            UserRepository userRepository,
                            RewardStatsService rewardStatsService) {
        this.badgeRepository = badgeRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.userRepository = userRepository;
        this.rewardStatsService = rewardStatsService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<BadgeResponse> getBadgesForUser(UserPrincipal currentUser) {
        Long userId = currentUser.getId();
        return getBadgesForUser(userId, rewardStatsService.statsFor(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<BadgeResponse> getBadgesForUser(Long userId, UserRewardStats stats) {
        Map<Long, UserBadge> earned = userBadgeRepository.findByUserIdWithBadge(userId).stream()
                .collect(Collectors.toMap(ub -> ub.getBadge().getId(), Function.identity(), (a, b) -> a));

        return badgeRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(badge -> {
                    UserBadge ub = earned.get(badge.getId());
                    double progress = Math.min(valueFor(badge.getTriggerType(), stats), badge.getThreshold());
                    return toResponse(badge, ub, ub != null ? badge.getThreshold() : progress);
                })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<BadgeResponse> getAllBadges() {
        return badgeRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(badge -> toResponse(badge, null, null))
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public List<Badge> checkForAndAwardBadges(Long userId) {
        UserRewardStats stats = rewardStatsService.statsFor(userId);
        Set<Long> alreadyEarned = userBadgeRepository.findByUserId(userId).stream()
                .map(ub -> ub.getBadge().getId())
                .collect(Collectors.toSet());

        List<Badge> newlyAwarded = new ArrayList<>();
        for (Badge badge : badgeRepository.findAllByOrderBySortOrderAscIdAsc()) {
            if (alreadyEarned.contains(badge.getId())) {
                continue;
            }
            if (valueFor(badge.getTriggerType(), stats) >= badge.getThreshold()) {
                userBadgeRepository.save(UserBadge.builder()
                        .user(userRepository.getReferenceById(userId))
                        .badge(badge)
                        .awardedAt(LocalDateTime.now())
                        .build());
                newlyAwarded.add(badge);
                log.info("Awarded badge '{}' to user {}", badge.getName(), userId);
            }
        }
        return newlyAwarded;
    }

    private static double valueFor(BadgeTriggerType trigger, UserRewardStats stats) {
        return switch (trigger) {
            case STREAK_DAYS -> stats.longestStreak();
            case CARBON_SAVED -> stats.carbonAvoidedKg();
            case GOAL_COMPLETED -> stats.goalsCompleted();
            case ACTIVITIES_LOGGED -> stats.totalActivities();
            case GREEN_TRIPS -> stats.greenTrips();
            case PLANT_BASED_MEALS -> stats.plantBasedMeals();
        };
    }

    private static BadgeResponse toResponse(Badge badge, UserBadge earned, Double progress) {
        return BadgeResponse.builder()
                .id(badge.getId())
                .name(badge.getName())
                .description(badge.getDescription())
                .triggerType(badge.getTriggerType().name())
                .threshold(badge.getThreshold())
                .awarded(earned != null)
                .awardedAt(earned != null ? earned.getAwardedAt() : null)
                .icon(badge.getIcon())
                .points(badge.getPoints())
                .tier(badge.getTier())
                .progress(progress != null ? RewardStatsService.round2(progress) : null)
                .build();
    }
}
