package com.carbontrack.repository;

import com.carbontrack.entity.UserBadge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface UserBadgeRepository extends JpaRepository<UserBadge, Long> {
    List<UserBadge> findByUserId(Long userId);

    @Query("SELECT ub FROM UserBadge ub JOIN FETCH ub.badge WHERE ub.user.id = :userId ORDER BY ub.awardedAt DESC")
    List<UserBadge> findByUserIdWithBadge(@Param("userId") Long userId);

    @Query("SELECT ub FROM UserBadge ub JOIN FETCH ub.badge WHERE ub.user.id = :userId AND ub.awardedAt >= :since ORDER BY ub.awardedAt DESC")
    List<UserBadge> findByUserIdAwardedSince(@Param("userId") Long userId, @Param("since") java.time.LocalDateTime since);

    /** Rows of [userId, SUM(badge.points)] for badges awarded inside a window. */
    @Query("SELECT ub.user.id, COALESCE(SUM(ub.badge.points), 0) FROM UserBadge ub " +
           "WHERE ub.awardedAt BETWEEN :start AND :end GROUP BY ub.user.id")
    List<Object[]> sumBadgePointsByUser(@Param("start") java.time.LocalDateTime start, @Param("end") java.time.LocalDateTime end);
    boolean existsByUserIdAndBadgeId(Long userId, Long badgeId);

    @Query("SELECT ub.user.id, COUNT(ub) FROM UserBadge ub WHERE ub.user.id IN :userIds GROUP BY ub.user.id")
    List<Object[]> countBadgesByUserIds(@Param("userIds") List<Long> userIds);
}
