package com.carbontrack.repository;

import com.carbontrack.entity.ActivityCategory;
import com.carbontrack.entity.ActivityLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {
    List<ActivityLog> findByUserIdOrderByLogDateDesc(Long userId);

    org.springframework.data.domain.Page<ActivityLog> findByUserId(Long userId, org.springframework.data.domain.Pageable pageable);

    @Query("SELECT MIN(al.logDate) FROM ActivityLog al WHERE al.user.id = :userId")
    java.util.Optional<LocalDateTime> getFirstActivityLogDate(@Param("userId") Long userId);
    
    List<ActivityLog> findByUserIdAndLogDateBetweenOrderByLogDateDesc(Long userId, LocalDateTime start, LocalDateTime end);

    @Query("SELECT COALESCE(SUM(al.co2e), 0.0) FROM ActivityLog al WHERE al.user.id = :userId")
    Double getTotalCo2eByUserId(@Param("userId") Long userId);

    @Query("SELECT COALESCE(SUM(al.co2e), 0.0) FROM ActivityLog al WHERE al.user.id = :userId AND al.logDate >= :startDate")
    Double sumCo2eByUserIdAndStartDate(@Param("userId") Long userId, @Param("startDate") LocalDateTime startDate);

    @Query("SELECT COALESCE(SUM(al.co2e), 0.0) FROM ActivityLog al WHERE al.user.id = :userId AND al.logDate BETWEEN :startDate AND :endDate")
    Double sumCo2eByUserIdAndDateRange(@Param("userId") Long userId, @Param("startDate") LocalDateTime startDate, @Param("endDate") LocalDateTime endDate);

    @Query("SELECT al.category as category, COALESCE(SUM(al.co2e), 0.0) as total " +
           "FROM ActivityLog al WHERE al.user.id = :userId AND al.logDate >= :startDate " +
           "GROUP BY al.category")
    List<Object[]> sumCo2eByCategory(@Param("userId") Long userId, @Param("startDate") LocalDateTime startDate);

    @Query("SELECT CAST(al.logDate AS date) FROM ActivityLog al WHERE al.user.id = :userId AND al.logDate >= :startDate ORDER BY CAST(al.logDate AS date) DESC")
    List<java.sql.Date> findDistinctLogDatesFrom(@Param("userId") Long userId, @Param("startDate") LocalDateTime startDate);

    @Query("SELECT al.user.id as userId, " +
           "COALESCE(u.username, 'Anonymous') as username, " +
           "COALESCE(SUM(al.co2e), 0.0) as totalCo2e " +
           "FROM ActivityLog al " +
           "JOIN al.user u " +
           "WHERE u.enabled = true " +
           "GROUP BY al.user.id, u.username " +
           "ORDER BY totalCo2e ASC")
    List<Object[]> getLeaderboardData();

    @Query("SELECT COALESCE(SUM(al.co2e), 0.0) FROM ActivityLog al " +
           "JOIN al.user u " +
           "WHERE u.organization.id = :orgId AND al.logDate >= :startDate")
    Double sumOrganizationCo2eFromDate(@Param("orgId") Long orgId, @Param("startDate") LocalDateTime startDate);

    // ── Reward engine queries ──────────────────────────────────────────────

    /** Rows of [activityType, SUM(quantity), COUNT(*)] for one user inside a time window. */
    @Query("SELECT al.activityType, COALESCE(SUM(al.quantity), 0.0), COUNT(al) FROM ActivityLog al " +
           "WHERE al.user.id = :userId AND al.logDate BETWEEN :startDate AND :endDate " +
           "GROUP BY al.activityType")
    List<Object[]> sumQuantityByActivityType(@Param("userId") Long userId,
                                             @Param("startDate") LocalDateTime startDate,
                                             @Param("endDate") LocalDateTime endDate);

    /** Rows of [userId, activityType, SUM(quantity), COUNT(*)] for every enabled user inside a window. */
    @Query("SELECT al.user.id, al.activityType, COALESCE(SUM(al.quantity), 0.0), COUNT(al) FROM ActivityLog al " +
           "WHERE al.user.enabled = true AND al.logDate BETWEEN :startDate AND :endDate " +
           "GROUP BY al.user.id, al.activityType")
    List<Object[]> sumQuantityByUserAndActivityType(@Param("startDate") LocalDateTime startDate,
                                                   @Param("endDate") LocalDateTime endDate);

    /** Rows of [userId, logDate] for every enabled user inside a window (deduplicated per day in Java). */
    @Query("SELECT al.user.id, al.logDate FROM ActivityLog al " +
           "WHERE al.user.enabled = true AND al.logDate BETWEEN :startDate AND :endDate")
    List<Object[]> findUserLogTimestamps(@Param("startDate") LocalDateTime startDate,
                                         @Param("endDate") LocalDateTime endDate);

    @Query("SELECT al.logDate FROM ActivityLog al WHERE al.user.id = :userId AND al.logDate BETWEEN :startDate AND :endDate")
    List<LocalDateTime> findLogTimestamps(@Param("userId") Long userId,
                                          @Param("startDate") LocalDateTime startDate,
                                          @Param("endDate") LocalDateTime endDate);

    @Query("SELECT DISTINCT al.user.id FROM ActivityLog al WHERE al.logDate BETWEEN :startDate AND :endDate")
    List<Long> findDistinctUserIdsWithLogsBetween(@Param("startDate") LocalDateTime startDate,
                                                  @Param("endDate") LocalDateTime endDate);
}
