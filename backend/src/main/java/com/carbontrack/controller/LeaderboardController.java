package com.carbontrack.controller;

import com.carbontrack.dto.ApiResponse;
import com.carbontrack.dto.LeaderboardResponse;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.LeaderboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/leaderboard")
@Tag(name = "Leaderboard", description = "Endpoints for viewing the carbon footprint community leaderboard")
@SecurityRequirement(name = "bearerAuth")
public class LeaderboardController {

    private final LeaderboardService leaderboardService;

    public LeaderboardController(LeaderboardService leaderboardService) {
        this.leaderboardService = leaderboardService;
    }

    @GetMapping
    @Operation(summary = "Top 50 users by eco points for a period (week, month or all)")
    public ResponseEntity<ApiResponse<List<LeaderboardResponse>>> getLeaderboard(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "month") String period) {
        List<LeaderboardResponse> response = leaderboardService.getLeaderboard(currentUser, period);
        return ResponseEntity.ok(ApiResponse.success("Leaderboard retrieved successfully", response));
    }
}
