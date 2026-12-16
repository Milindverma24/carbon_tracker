package com.carbontrack.service.rewards;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class RewardRulesTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 16);

    @Test
    void pointsCombineConsistencyAvoidedGoalsAndBadges() {
        // 3 days × 10 + 2 kg × 5 + 1 goal × 100 + 30 badge points
        assertEquals(30 + 10 + 100 + 30, RewardRules.points(3, 2.0, 1, 30));
    }

    @Test
    void levelsFollowThresholds() {
        assertEquals("Seedling", RewardRules.levelFor(0).name());
        assertEquals("Seedling", RewardRules.levelFor(199).name());
        assertEquals("Sprout", RewardRules.levelFor(200).name());
        assertEquals("Old-growth forest", RewardRules.levelFor(100_000).name());
        assertNull(RewardRules.nextLevel(RewardRules.levelFor(100_000)));
        assertEquals("Sapling", RewardRules.nextLevel(RewardRules.levelFor(250)).name());
    }

    @Test
    void avoidedComparesAgainstUsualAlternative() {
        Map<String, Double> factors = RewardRules.FALLBACK_FACTORS;
        // 10 km by train instead of petrol car: 10 × (0.18 − 0.04)
        assertEquals(1.4, RewardStatsService.avoidedFor("TRAIN", 10, factors), 1e-9);
        // A vegan meal instead of meat: 3.0 − 0.5
        assertEquals(2.5, RewardStatsService.avoidedFor("MEAL_VEGAN", 1, factors), 1e-9);
        // High-carbon choices avoid nothing
        assertEquals(0.0, RewardStatsService.avoidedFor("CAR_PETROL", 50, factors));
        assertEquals(0.0, RewardStatsService.avoidedFor("FLIGHT_LONG_HAUL", 500, factors));
    }

    @Test
    void streakStaysAliveUntilEndOfToday() {
        Set<LocalDate> days = Set.of(TODAY.minusDays(1), TODAY.minusDays(2), TODAY.minusDays(3));
        int[] s = RewardStatsService.streaks(days, TODAY);
        assertEquals(3, s[0]);
        assertEquals(3, s[1]);
    }

    @Test
    void streakBreaksAfterAMissedDayButLongestIsKept() {
        Set<LocalDate> days = Set.of(
                TODAY.minusDays(10), TODAY.minusDays(9), TODAY.minusDays(8), TODAY.minusDays(7), TODAY.minusDays(6),
                TODAY);
        int[] s = RewardStatsService.streaks(days, TODAY);
        assertEquals(1, s[0]);
        assertEquals(5, s[1]);
    }

    @Test
    void noActivityMeansNoStreak() {
        assertArrayEquals(new int[]{0, 0}, RewardStatsService.streaks(Set.of(), TODAY));
        assertArrayEquals(new int[]{0, 1}, RewardStatsService.streaks(Set.of(TODAY.minusDays(5)), TODAY));
    }
}
