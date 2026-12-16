package com.carbontrack.service.rewards;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Single source of truth for how eco points, levels and "carbon avoided" are scored.
 *
 * <p>Points reward two things that can't be gamed by simply not logging:
 * <ul>
 *   <li><b>Consistency</b> – every day with at least one entry earns {@link #POINTS_PER_ACTIVE_DAY}.</li>
 *   <li><b>Lower-carbon choices</b> – each kg of CO2e avoided versus the usual alternative
 *       (petrol car, meat meal, grid power) earns {@link #POINTS_PER_KG_AVOIDED}.</li>
 * </ul>
 * Completed goals and earned badges add their own bonuses on top.
 */
public final class RewardRules {

    private RewardRules() {
    }

    public static final int POINTS_PER_ACTIVE_DAY = 10;
    public static final int POINTS_PER_KG_AVOIDED = 5;
    public static final int POINTS_PER_GOAL_COMPLETED = 100;

    /**
     * Lower-carbon activity → the higher-carbon activity it replaces.
     * Avoided CO2e = quantity × (referenceFactor − activityFactor).
     */
    public static final Map<String, String> REFERENCE_ACTIVITY = Map.of(
            "BUS", "CAR_PETROL",
            "TRAIN", "CAR_PETROL",
            "CAR_ELECTRIC", "CAR_PETROL",
            "CAR_DIESEL", "CAR_PETROL",
            "ELECTRICITY_SOLAR", "ELECTRICITY_GRID",
            "MEAL_VEGAN", "MEAL_MEAT",
            "MEAL_VEGETARIAN", "MEAL_MEAT",
            "MEAL_FISH", "MEAL_MEAT"
    );

    /** Used when the emission factor table is missing a row (mirrors V2 seed data). */
    public static final Map<String, Double> FALLBACK_FACTORS = Map.ofEntries(
            Map.entry("CAR_PETROL", 0.18), Map.entry("CAR_DIESEL", 0.17), Map.entry("CAR_ELECTRIC", 0.05),
            Map.entry("BUS", 0.08), Map.entry("TRAIN", 0.04),
            Map.entry("ELECTRICITY_GRID", 0.45), Map.entry("ELECTRICITY_SOLAR", 0.05),
            Map.entry("MEAL_VEGAN", 0.50), Map.entry("MEAL_VEGETARIAN", 1.20),
            Map.entry("MEAL_MEAT", 3.00), Map.entry("MEAL_FISH", 1.80)
    );

    public static final Set<String> GREEN_TRIP_TYPES = Set.of("BUS", "TRAIN", "CAR_ELECTRIC");
    public static final Set<String> PLANT_MEAL_TYPES = Set.of("MEAL_VEGAN", "MEAL_VEGETARIAN");

    public record Level(int index, String name, int minPoints) {
    }

    public static final List<Level> LEVELS = List.of(
            new Level(1, "Seedling", 0),
            new Level(2, "Sprout", 200),
            new Level(3, "Sapling", 500),
            new Level(4, "Young tree", 1000),
            new Level(5, "Grove", 2000),
            new Level(6, "Woodland", 4000),
            new Level(7, "Old-growth forest", 7500)
    );

    public static Level levelFor(int points) {
        Level current = LEVELS.get(0);
        for (Level level : LEVELS) {
            if (points >= level.minPoints()) {
                current = level;
            }
        }
        return current;
    }

    /** The level after {@code level}, or null at the top. */
    public static Level nextLevel(Level level) {
        int idx = level.index();
        return idx < LEVELS.size() ? LEVELS.get(idx) : null;
    }

    public static int points(int activeDays, double carbonAvoidedKg, int goalsCompleted, int badgePoints) {
        return activeDays * POINTS_PER_ACTIVE_DAY
                + (int) Math.round(carbonAvoidedKg * POINTS_PER_KG_AVOIDED)
                + goalsCompleted * POINTS_PER_GOAL_COMPLETED
                + badgePoints;
    }
}
