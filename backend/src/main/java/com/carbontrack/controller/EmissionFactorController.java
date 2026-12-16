package com.carbontrack.controller;

import com.carbontrack.dto.ApiResponse;
import com.carbontrack.service.rewards.RewardStatsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Public, read-only emission factors so the UI can preview CO2e before an entry is saved.
 */
@RestController
@RequestMapping("/api/emission-factors")
@Tag(name = "Emission factors", description = "Read-only emission factors (kg CO2e per unit)")
public class EmissionFactorController {

    private final RewardStatsService rewardStatsService;

    public EmissionFactorController(RewardStatsService rewardStatsService) {
        this.rewardStatsService = rewardStatsService;
    }

    @GetMapping
    @Operation(summary = "Map of activity type to kg CO2e per unit")
    public ResponseEntity<ApiResponse<Map<String, Double>>> getFactors() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(10, TimeUnit.MINUTES).cachePublic())
                .body(ApiResponse.success("Emission factors retrieved", rewardStatsService.factorMap()));
    }
}
