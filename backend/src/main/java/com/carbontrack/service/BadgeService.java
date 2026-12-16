package com.carbontrack.service;

import com.carbontrack.dto.BadgeResponse;
import com.carbontrack.entity.Badge;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.rewards.UserRewardStats;

import java.util.List;

public interface BadgeService {
    List<BadgeResponse> getBadgesForUser(UserPrincipal currentUser);

    List<BadgeResponse> getBadgesForUser(Long userId, UserRewardStats stats);

    List<BadgeResponse> getAllBadges();

    /**
     * Awards every badge the user now qualifies for.
     *
     * @return the badges that were newly awarded by this call (empty if none)
     */
    List<Badge> checkForAndAwardBadges(Long userId);
}
