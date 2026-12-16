package com.carbontrack.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "badges")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Badge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String name;

    @Column(nullable = false, length = 255)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "trigger_type", nullable = false, length = 100)
    private BadgeTriggerType triggerType;

    @Column(nullable = false)
    private Double threshold;

    /** Icon key understood by the frontend (e.g. flame, leaf, bus). */
    @Column(nullable = false, length = 50)
    @Builder.Default
    private String icon = "award";

    /** Eco points granted when the badge is earned. */
    @Column(nullable = false)
    @Builder.Default
    private Integer points = 50;

    /** BRONZE, SILVER or GOLD. */
    @Column(nullable = false, length = 20)
    @Builder.Default
    private String tier = "BRONZE";

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;
}
