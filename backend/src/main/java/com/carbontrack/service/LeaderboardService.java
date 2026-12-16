package com.carbontrack.service;

import com.carbontrack.dto.LeaderboardResponse;
import com.carbontrack.security.UserPrincipal;

import java.util.List;

public interface LeaderboardService {
    /**
     * @param period "week", "month" or "all"
     * @return the top 50 by eco points, plus the current user's own row if they're outside it
     */
    List<LeaderboardResponse> getLeaderboard(UserPrincipal currentUser, String period);
}
