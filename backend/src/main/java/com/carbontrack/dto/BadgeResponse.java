package com.carbontrack.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BadgeResponse {
    private Long id;
    private String name;
    private String description;
    private String triggerType;
    private Double threshold;
    private LocalDateTime awardedAt;
    private boolean awarded;

    /** Icon key (flame, leaf, bus, target, trending-down, notebook, sprout, award). */
    private String icon;
    private Integer points;
    /** BRONZE, SILVER or GOLD. */
    private String tier;
    /** The user's current value for this badge's trigger (e.g. 4 of a 7 day streak). */
    private Double progress;
}
