package com.carbontrack.service.impl;

import com.carbontrack.dto.GoalPredictionResponse;
import com.carbontrack.dto.GoalProgressResponse;
import com.carbontrack.dto.GoalRequest;
import com.carbontrack.dto.GoalResponse;
import com.carbontrack.entity.Goal;
import com.carbontrack.entity.GoalStatus;
import com.carbontrack.entity.Role;
import com.carbontrack.entity.User;
import com.carbontrack.exception.BadRequestException;
import com.carbontrack.exception.ResourceNotFoundException;
import com.carbontrack.mapper.GoalMapper;
import com.carbontrack.repository.ActivityLogRepository;
import com.carbontrack.repository.GoalRepository;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.GoalService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class GoalServiceImpl implements GoalService {

    /**
     * Reference daily footprint (kg CO2e) a user is compared against. Savings are only counted
     * for days the user actually logged, so skipping logging never "saves" carbon.
     */
    private final double dailyBaselineCo2e;

    private final GoalRepository goalRepository;
    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final org.springframework.context.ApplicationEventPublisher eventPublisher;

    public GoalServiceImpl(GoalRepository goalRepository,
                           UserRepository userRepository,
                           ActivityLogRepository activityLogRepository,
                           org.springframework.context.ApplicationEventPublisher eventPublisher,
                           @org.springframework.beans.factory.annotation.Value("${app.rewards.daily-baseline-kg:15.0}") double dailyBaselineCo2e) {
        this.dailyBaselineCo2e = dailyBaselineCo2e;
        this.goalRepository = goalRepository;
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.eventPublisher = eventPublisher;
    }

    @Override
    @Transactional
    public GoalResponse createGoal(GoalRequest request, UserPrincipal currentUser) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUser.getId()));

        // Ensure user does not have multiple active goals (limit 3 active goals max to stay focused)
        List<Goal> activeGoals = goalRepository.findByUserIdAndStatus(currentUser.getId(), GoalStatus.ACTIVE);
        if (activeGoals.size() >= 3) {
            throw new BadRequestException("You can have a maximum of 3 active goals at the same time.");
        }

        // Goals look forward: a past start date would count old entries and complete instantly
        LocalDate today = LocalDate.now();
        if (request.getStartDate().isBefore(today)) {
            throw new BadRequestException("Goals can't start in the past. Choose today or a later date.");
        }
        if (request.getStartDate().isAfter(today.plusDays(30))) {
            throw new BadRequestException("Goals can start at most 30 days from today.");
        }
        if (request.getPeriodDays() > 365) {
            throw new BadRequestException("Goals can last up to 365 days.");
        }

        Goal goal = Goal.builder()
                .user(user)
                .targetReduction(request.getTargetReduction())
                .periodDays(request.getPeriodDays())
                .startDate(request.getStartDate())
                .status(GoalStatus.ACTIVE)
                .build();

        goal = goalRepository.save(goal);
        eventPublisher.publishEvent(new com.carbontrack.event.EventCreatedEvent(this, goal));
        return GoalMapper.toResponse(goal);
    }

    @Override
    @Transactional
    public GoalResponse updateGoal(Long goalId, GoalRequest request, UserPrincipal currentUser) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal", "id", goalId));

        if (!goal.getUser().getId().equals(currentUser.getId()) && !currentUser.getAuthorities().toString().contains(Role.ROLE_ADMIN.name())) {
            throw new AccessDeniedException("You do not have permission to update this goal.");
        }

        goal.setTargetReduction(request.getTargetReduction());
        goal.setPeriodDays(request.getPeriodDays());
        goal.setStartDate(request.getStartDate());

        goal = goalRepository.save(goal);
        return GoalMapper.toResponse(goal);
    }

    @Override
    @Transactional
    public void deleteGoal(Long goalId, UserPrincipal currentUser) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal", "id", goalId));

        if (!goal.getUser().getId().equals(currentUser.getId()) && !currentUser.getAuthorities().toString().contains(Role.ROLE_ADMIN.name())) {
            throw new AccessDeniedException("You do not have permission to delete this goal.");
        }

        goalRepository.delete(goal);
    }

    @Override
    @Transactional(readOnly = true)
    public List<GoalResponse> getGoalsForUser(UserPrincipal currentUser) {
        return goalRepository.findByUserId(currentUser.getId()).stream()
                .map(GoalMapper::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public GoalProgressResponse getGoalProgress(Long goalId, UserPrincipal currentUser) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal", "id", goalId));

        if (!goal.getUser().getId().equals(currentUser.getId()) && !currentUser.getAuthorities().toString().contains(Role.ROLE_ADMIN.name())) {
            throw new AccessDeniedException("You do not have permission to view progress for this goal.");
        }

        LocalDate now = LocalDate.now();
        Savings savings = computeSavings(goal, now);
        double percentComplete = Math.min(100.0, (savings.carbonSaved() / goal.getTargetReduction()) * 100.0);
        if (goal.getStatus() == GoalStatus.COMPLETED) {
            percentComplete = 100.0;
        }
        long daysRemaining = Math.max(0, ChronoUnit.DAYS.between(now, lastDay(goal)) + 1);
        if (now.isBefore(goal.getStartDate())) {
            daysRemaining = goal.getPeriodDays();
        }
        double baselineEmissions = savings.baseline();
        Double actualEmissions = savings.actual();
        double carbonSaved = savings.carbonSaved();

        return GoalProgressResponse.builder()
                .goalId(goal.getId())
                .targetReduction(goal.getTargetReduction())
                .periodDays(goal.getPeriodDays())
                .startDate(goal.getStartDate())
                .status(goal.getStatus().name())
                .baselineEmissions(baselineEmissions)
                .actualEmissions(actualEmissions)
                .carbonSaved(carbonSaved)
                .percentComplete(Math.round(percentComplete * 10.0) / 10.0)
                .daysRemaining(daysRemaining)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public GoalPredictionResponse predictGoalCompletion(Long goalId, UserPrincipal currentUser) {
        GoalProgressResponse progress = getGoalProgress(goalId, currentUser);
        LocalDate now = LocalDate.now();
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal", "id", goalId));

        long daysElapsed = ChronoUnit.DAYS.between(progress.getStartDate(), now) + 1;
        daysElapsed = Math.max(1, Math.min(goal.getPeriodDays(), daysElapsed));

        double currentDailySavingRate = progress.getCarbonSaved() / daysElapsed;
        double carbonRemaining = Math.max(0.0, progress.getTargetReduction() - progress.getCarbonSaved());

        double dailySavingRateNeeded = progress.getDaysRemaining() > 0 ? carbonRemaining / progress.getDaysRemaining() : 0.0;
        boolean onTrack = currentDailySavingRate >= dailySavingRateNeeded;

        LocalDate estimatedCompletionDate = null;
        if (progress.getCarbonSaved() >= progress.getTargetReduction()) {
            estimatedCompletionDate = now;
        } else if (currentDailySavingRate > 0.01) {
            long daysToTarget = (long) Math.ceil(carbonRemaining / currentDailySavingRate);
            estimatedCompletionDate = now.plusDays(daysToTarget);
        }

        String predictedStatus = onTrack ? "WILL_ACHIEVE" : "BEHIND_SCHEDULE";
        if (progress.getStatus().equals(GoalStatus.COMPLETED.name())) {
            predictedStatus = "COMPLETED";
        } else if (progress.getStatus().equals(GoalStatus.FAILED.name())) {
            predictedStatus = "FAILED";
        }

        return GoalPredictionResponse.builder()
                .goalId(goalId)
                .targetReduction(progress.getTargetReduction())
                .daysRemaining(progress.getDaysRemaining())
                .dailySavingRateNeeded(dailySavingRateNeeded)
                .currentDailySavingRate(currentDailySavingRate)
                .onTrack(onTrack)
                .predictedStatus(predictedStatus)
                .estimatedCompletionDate(estimatedCompletionDate)
                .build();
    }

    @Override
    @Transactional
    public void checkAndUpdateGoalsProgress(Long userId) {
        List<Goal> activeGoals = goalRepository.findByUserIdAndStatus(userId, GoalStatus.ACTIVE);
        LocalDate now = LocalDate.now();

        for (Goal goal : activeGoals) {
            Savings savings = computeSavings(goal, now);
            if (savings.carbonSaved() >= goal.getTargetReduction()) {
                // Target reached – complete early, no need to wait for the period to end
                goal.setStatus(GoalStatus.COMPLETED);
                goalRepository.save(goal);
            } else if (now.isAfter(lastDay(goal))) {
                goal.setStatus(GoalStatus.FAILED);
                goalRepository.save(goal);
            }
        }
    }

    /** The final calendar day included in the goal (start day counts as day 1). */
    private static LocalDate lastDay(Goal goal) {
        return goal.getStartDate().plusDays(goal.getPeriodDays() - 1L);
    }

    private record Savings(double baseline, double actual, double carbonSaved, int loggedDays) {
    }

    /** Savings from the goal start up to today (or the goal end, whichever is first). */
    private Savings computeSavings(Goal goal, LocalDate today) {
        LocalDate end = today.isAfter(lastDay(goal)) ? lastDay(goal) : today;
        if (end.isBefore(goal.getStartDate())) {
            return new Savings(0.0, 0.0, 0.0, 0);
        }
        LocalDateTime start = goal.getStartDate().atStartOfDay();
        LocalDateTime endTime = end.atTime(LocalTime.MAX);
        Long userId = goal.getUser().getId();

        Double actual = activityLogRepository.sumCo2eByUserIdAndDateRange(userId, start, endTime);
        actual = actual != null ? actual : 0.0;
        int loggedDays = com.carbontrack.service.rewards.RewardStatsService
                .distinctDays(activityLogRepository.findLogTimestamps(userId, start, endTime)).size();

        double baseline = dailyBaselineCo2e * loggedDays;
        double saved = Math.max(0.0, baseline - actual);
        return new Savings(round2(baseline), round2(actual), round2(saved), loggedDays);
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
