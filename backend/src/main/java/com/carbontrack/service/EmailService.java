package com.carbontrack.service;

import com.carbontrack.dto.WeeklyDigest;
import com.carbontrack.entity.Badge;
import com.carbontrack.entity.User;

import java.util.List;

public interface EmailService {
    void sendWelcomeEmail(User user);

    void sendPasswordResetEmail(User user, String token);

    void sendStreakWarningEmail(User user, int currentStreak);

    void sendWeeklyDigestEmail(User user, WeeklyDigest digest);

    void sendBadgeUnlockedEmail(User user, List<Badge> badges, int totalPoints, String levelName);
}
