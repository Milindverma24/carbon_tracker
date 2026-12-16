package com.carbontrack.service.impl;

import com.carbontrack.dto.LeaderboardResponse;
import com.carbontrack.entity.Goal;
import com.carbontrack.entity.GoalStatus;
import com.carbontrack.entity.User;
import com.carbontrack.repository.ActivityLogRepository;
import com.carbontrack.repository.GoalRepository;
import com.carbontrack.repository.UserBadgeRepository;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.LeaderboardService;
import com.carbontrack.service.rewards.RewardRules;
import com.carbontrack.service.rewards.RewardStatsService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Ranks users by eco points earned in a period, using the same rules as the rewards page
 * (active days, carbon avoided, completed goals, badge points).
 */
@Service
public class LeaderboardServiceImpl implements LeaderboardService {

    private static final int TOP_N = 50;

    private final ActivityLogRepository activityLogRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final GoalRepository goalRepository;
    private final UserRepository userRepository;
    private final RewardStatsService rewardStatsService;

    public LeaderboardServiceImpl(ActivityLogRepository activityLogRepository,
                                  UserBadgeRepository userBadgeRepository,
                                  GoalRepository goalRepository,
                                  UserRepository userRepository,
                                  RewardStatsService rewardStatsService) {
        this.activityLogRepository = activityLogRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.goalRepository = goalRepository;
        this.userRepository = userRepository;
        this.rewardStatsService = rewardStatsService;
    }

    private static final class Row {
        double avoided;
        int activeDays;
        int goals;
        int badgePoints;

        int points() {
            return RewardRules.points(activeDays, avoided, goals, badgePoints);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<LeaderboardResponse> getLeaderboard(UserPrincipal currentUser, String period) {
        LocalDate today = LocalDate.now();
        LocalDateTime start = switch (period == null ? "month" : period.toLowerCase(Locale.ROOT)) {
            case "week" -> today.with(DayOfWeek.MONDAY).atStartOfDay();
            case "all" -> RewardStatsService.BEGINNING;
            default -> today.withDayOfMonth(1).atStartOfDay();
        };
        LocalDateTime end = RewardStatsService.farFuture();

        Map<Long, Row> rows = new HashMap<>();
        Map<String, Double> factors = rewardStatsService.factorMap();

        for (Object[] r : activityLogRepository.sumQuantityByUserAndActivityType(start, end)) {
            Row row = rows.computeIfAbsent((Long) r[0], id -> new Row());
            row.avoided += RewardStatsService.avoidedFor((String) r[1], ((Number) r[2]).doubleValue(), factors);
        }

        Map<Long, Set<LocalDate>> days = new HashMap<>();
        for (Object[] r : activityLogRepository.findUserLogTimestamps(start, end)) {
            days.computeIfAbsent((Long) r[0], id -> new HashSet<>()).add(((LocalDateTime) r[1]).toLocalDate());
        }
        days.forEach((userId, set) -> rows.computeIfAbsent(userId, id -> new Row()).activeDays = set.size());

        for (Object[] r : userBadgeRepository.sumBadgePointsByUser(start, end)) {
            rows.computeIfAbsent((Long) r[0], id -> new Row()).badgePoints = ((Number) r[1]).intValue();
        }

        // Goals count toward the period in which they ended
        LocalDate periodStart = start.toLocalDate();
        for (Goal goal : goalRepository.findByStatus(GoalStatus.COMPLETED)) {
            LocalDate goalEnd = goal.getStartDate().plusDays(goal.getPeriodDays() - 1L);
            if (!goalEnd.isBefore(periodStart)) {
                rows.computeIfAbsent(goal.getUser().getId(), id -> new Row()).goals++;
            }
        }

        if (rows.isEmpty()) {
            return List.of();
        }

        Map<Long, User> users = userRepository.findAllById(rows.keySet()).stream()
                .filter(u -> Boolean.TRUE.equals(u.getEnabled()))
                // Demo accounts only ever see themselves; nobody else sees them
                .filter(u -> !u.isDemo() || u.getId().equals(currentUser != null ? currentUser.getId() : null))
                .collect(Collectors.toMap(User::getId, Function.identity()));

        List<Map.Entry<Long, Row>> ranked = rows.entrySet().stream()
                .filter(e -> users.containsKey(e.getKey()) && e.getValue().points() > 0)
                .sorted(Comparator.<Map.Entry<Long, Row>>comparingInt(e -> e.getValue().points()).reversed()
                        .thenComparing(e -> -e.getValue().avoided)
                        .thenComparing(Map.Entry::getKey))
                .collect(Collectors.toList());

        Map<Long, Long> badgeCounts = new HashMap<>();
        List<Long> ids = ranked.stream().map(Map.Entry::getKey).collect(Collectors.toList());
        if (!ids.isEmpty()) {
            for (Object[] r : userBadgeRepository.countBadgesByUserIds(ids)) {
                badgeCounts.put((Long) r[0], (Long) r[1]);
            }
        }

        Long me = currentUser != null ? currentUser.getId() : null;
        List<LeaderboardResponse> result = new ArrayList<>();
        int rank = 0;
        for (int i = 0; i < ranked.size(); i++) {
            // Tied points share a rank (1, 2, 2, 4)
            if (i == 0 || ranked.get(i).getValue().points() != ranked.get(i - 1).getValue().points()) {
                rank = i + 1;
            }
            Long userId = ranked.get(i).getKey();
            boolean isMe = userId.equals(me);
            if (i >= TOP_N && !isMe) {
                continue;
            }
            Row row = ranked.get(i).getValue();
            int points = row.points();
            result.add(LeaderboardResponse.builder()
                    .userId(userId)
                    .username(isMe ? users.get(userId).getUsername() : mask(users.get(userId).getUsername()))
                    .rank(rank)
                    .points(points)
                    .levelName(RewardRules.levelFor(points).name())
                    .carbonAvoidedKg(RewardStatsService.round2(row.avoided))
                    .activeDays(row.activeDays)
                    .badgesCount(badgeCounts.getOrDefault(userId, 0L).intValue())
                    .currentUser(isMe)
                    .build());
            if (i >= TOP_N && isMe) {
                break;
            }
        }
        return result;
    }

    private static String mask(String username) {
        if (username == null || username.length() < 3) {
            return "Anonymous";
        }
        return username.charAt(0) + "•••" + username.charAt(username.length() - 1);
    }
}
