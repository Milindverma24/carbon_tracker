package com.carbontrack.service.impl;

import com.carbontrack.dto.ActivityLogRequest;
import com.carbontrack.dto.ActivityLogResponse;
import com.carbontrack.entity.ActivityLog;
import com.carbontrack.entity.Role;
import com.carbontrack.entity.User;
import com.carbontrack.event.ActivityLoggedEvent;
import com.carbontrack.exception.BadRequestException;
import com.carbontrack.exception.ResourceNotFoundException;
import com.carbontrack.mapper.ActivityLogMapper;
import com.carbontrack.repository.ActivityLogRepository;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.ActivityLogService;
import com.carbontrack.service.EmissionCalculatorService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Caching;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ActivityLogServiceImpl implements ActivityLogService {

    private final ActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;
    private final EmissionCalculatorService emissionCalculatorService;
    private final ApplicationEventPublisher eventPublisher;

    public ActivityLogServiceImpl(ActivityLogRepository activityLogRepository,
                                  UserRepository userRepository,
                                  EmissionCalculatorService emissionCalculatorService,
                                  ApplicationEventPublisher eventPublisher) {
        this.activityLogRepository = activityLogRepository;
        this.userRepository = userRepository;
        this.emissionCalculatorService = emissionCalculatorService;
        this.eventPublisher = eventPublisher;
    }

    @Override
    @Transactional
    @Caching(evict = {
        @CacheEvict(value = "dashboard", key = "#currentUser.id"),
        @CacheEvict(value = "analytics", key = "#currentUser.id"),
        @CacheEvict(value = "leaderboard", allEntries = true)
    })
    public ActivityLogResponse logActivity(ActivityLogRequest request, UserPrincipal currentUser) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUser.getId()));

        validatePlausibility(request, currentUser.getId());

        // Perform calculation using the DB-driven Emission Calculation Engine
        Double calculatedCo2e = emissionCalculatorService.calculateEmission(request.getActivityType(), request.getQuantity());

        // Validate units if they differ from expectations
        String expectedUnit = emissionCalculatorService.getStandardUnit(request.getActivityType());
        if (!expectedUnit.equalsIgnoreCase(request.getUnit())) {
            throw new BadRequestException("Invalid unit: '" + request.getUnit() + "' for activity: " + request.getActivityType() + ". Expected: '" + expectedUnit + "'");
        }

        ActivityLog log = ActivityLog.builder()
                .user(user)
                .category(request.getCategory())
                .activityType(request.getActivityType())
                .quantity(request.getQuantity())
                .unit(request.getUnit())
                .co2e(calculatedCo2e)
                .logDate(request.getLogDate() != null ? request.getLogDate() : LocalDateTime.now())
                .build();

        log = activityLogRepository.save(log);

        // Publish Spring Application Event for decoupled tasks (Goal checks, badge updates)
        eventPublisher.publishEvent(new ActivityLoggedEvent(this, log));

        // Publish CarbonCalculatedEvent for decoupled async calculations audit/stats
        eventPublisher.publishEvent(new com.carbontrack.event.CarbonCalculatedEvent(this, user.getId(), log.getActivityType(), log.getCo2e()));

        return ActivityLogMapper.toResponse(log);
    }

    /** Upper bound for a single entry, per activity type. Keeps typos and point farming out of the data. */
    private static final java.util.Map<String, Double> MAX_QUANTITY = java.util.Map.ofEntries(
            java.util.Map.entry("FLIGHT_SHORT_HAUL", 5_000.0), java.util.Map.entry("FLIGHT_LONG_HAUL", 20_000.0),
            java.util.Map.entry("CAR_PETROL", 2_000.0), java.util.Map.entry("CAR_DIESEL", 2_000.0),
            java.util.Map.entry("CAR_ELECTRIC", 2_000.0), java.util.Map.entry("BUS", 2_000.0), java.util.Map.entry("TRAIN", 3_000.0),
            java.util.Map.entry("ELECTRICITY_GRID", 2_000.0), java.util.Map.entry("ELECTRICITY_SOLAR", 2_000.0),
            java.util.Map.entry("MEAL_VEGAN", 10.0), java.util.Map.entry("MEAL_VEGETARIAN", 10.0),
            java.util.Map.entry("MEAL_MEAT", 10.0), java.util.Map.entry("MEAL_FISH", 10.0),
            java.util.Map.entry("SHOPPING_CLOTHING", 50.0), java.util.Map.entry("SHOPPING_ELECTRONICS", 20.0),
            java.util.Map.entry("SHOPPING_FURNITURE", 20.0), java.util.Map.entry("SHOPPING_GENERAL", 500.0)
    );
    private static final int MAX_ENTRIES_PER_DAY = 50;
    private static final int MAX_BACKDATE_DAYS = 7;

    private void validatePlausibility(ActivityLogRequest request, Long userId) {
        Double max = MAX_QUANTITY.get(request.getActivityType());
        if (max != null && request.getQuantity() > max) {
            throw new BadRequestException(String.format(java.util.Locale.ROOT,
                    "That's more than we accept in one entry (max %,.0f %s). Split it into separate entries if it's correct.",
                    max, request.getUnit()));
        }

        LocalDateTime now = LocalDateTime.now();
        if (request.getLogDate() != null) {
            if (request.getLogDate().isAfter(now.plusMinutes(5))) {
                throw new BadRequestException("Activities can't be logged for a future date.");
            }
            if (request.getLogDate().isBefore(now.toLocalDate().minusDays(MAX_BACKDATE_DAYS).atStartOfDay())) {
                throw new BadRequestException("Activities can only be added for the last " + MAX_BACKDATE_DAYS + " days.");
            }
        }

        java.time.LocalDate day = (request.getLogDate() != null ? request.getLogDate() : now).toLocalDate();
        int entriesThatDay = activityLogRepository.findLogTimestamps(userId, day.atStartOfDay(),
                day.atTime(java.time.LocalTime.MAX)).size();
        if (entriesThatDay >= MAX_ENTRIES_PER_DAY) {
            throw new BadRequestException("You've reached the limit of " + MAX_ENTRIES_PER_DAY + " entries for one day.");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<ActivityLogResponse> getActivitiesForUser(UserPrincipal currentUser) {
        return activityLogRepository.findByUserIdOrderByLogDateDesc(currentUser.getId()).stream()
                .map(ActivityLogMapper::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    @Caching(evict = {
        @CacheEvict(value = "dashboard", key = "#currentUser.id"),
        @CacheEvict(value = "analytics", key = "#currentUser.id"),
        @CacheEvict(value = "leaderboard", allEntries = true)
    })
    public void deleteActivity(Long id, UserPrincipal currentUser) {
        ActivityLog log = activityLogRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ActivityLog", "id", id));

        // Enforce owner verification
        if (!log.getUser().getId().equals(currentUser.getId()) && !currentUser.getAuthorities().toString().contains(Role.ROLE_ADMIN.name())) {
            throw new AccessDeniedException("You do not have permission to delete this activity log");
        }

        activityLogRepository.delete(log);
    }
}
