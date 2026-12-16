package com.carbontrack.service;

import com.carbontrack.dto.AuthResponse;
import com.carbontrack.entity.*;
import com.carbontrack.repository.ActivityLogRepository;
import com.carbontrack.repository.GoalRepository;
import com.carbontrack.repository.OrganizationRepository;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.security.JwtTokenProvider;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.rewards.RewardProcessor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * "Try the demo": every visitor gets their own throwaway account, already filled with a month of
 * realistic entries, a small team and a couple of goals, so they can look around without signing up
 * and without seeing anyone else's changes.
 *
 * Demo accounts have no password and a made-up address, so nobody can sign in to one again, reset
 * its password or get email from it. They are left off other people's leaderboards and are deleted
 * a day after they were made.
 */
@Slf4j
@Service
public class DemoAccountService {

    static final java.time.Duration LIFETIME = java.time.Duration.ofHours(24);
    private static final String EMAIL_DOMAIN = "@demo.carbonmitra.invalid";
    private static final char[] ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789".toCharArray();

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final ActivityLogRepository activityLogRepository;
    private final GoalRepository goalRepository;
    private final EmissionCalculatorService emissionCalculator;
    private final RewardProcessor rewardProcessor;
    private final JwtTokenProvider tokenProvider;
    private final SecureRandom secureRandom = new SecureRandom();

    public DemoAccountService(UserRepository userRepository,
                              OrganizationRepository organizationRepository,
                              ActivityLogRepository activityLogRepository,
                              GoalRepository goalRepository,
                              EmissionCalculatorService emissionCalculator,
                              RewardProcessor rewardProcessor,
                              JwtTokenProvider tokenProvider) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.activityLogRepository = activityLogRepository;
        this.goalRepository = goalRepository;
        this.emissionCalculator = emissionCalculator;
        this.rewardProcessor = rewardProcessor;
        this.tokenProvider = tokenProvider;
    }

    /** How each person in the demo gets around and eats. Keeps the four of them looking different. */
    private record Habits(String commute, double commuteKm, String fallbackCommute, double fallbackShare,
                          double meatShare, double kwhPerDay, double loggingShare, int days) {
    }

    private static final Habits YOU = new Habits("TRAIN", 9, "CAR_PETROL", 0.15, 0.25, 7, 0.75, 30);
    private static final List<String> TEAMMATES = List.of("asha", "rohan", "meera");
    private static final List<Habits> TEAMMATE_HABITS = List.of(
            new Habits("BUS", 7, "TRAIN", 0.3, 0.1, 5, 0.85, 21),
            new Habits("CAR_PETROL", 13, "BUS", 0.2, 0.5, 10, 0.7, 21),
            new Habits("CAR_ELECTRIC", 11, "TRAIN", 0.25, 0.05, 6, 0.9, 21));

    @Transactional
    public AuthResponse createDemoAccount() {
        String tag = randomTag();
        LocalDateTime now = LocalDateTime.now();

        Organization team = organizationRepository.save(Organization.builder().name("Lakeview Studio (demo)").build());
        User you = userRepository.save(demoUser("demo-" + tag, Role.ROLE_ORGANIZATION_ADMIN, team, now));
        team.setAdminUser(you);
        organizationRepository.save(team);

        Random random = new Random(secureRandom.nextLong());
        seedActivities(you, YOU, random, now, true);
        seedGoals(you, now.toLocalDate());

        for (int i = 0; i < TEAMMATES.size(); i++) {
            User mate = userRepository.save(demoUser(TEAMMATES.get(i) + "-" + tag, Role.ROLE_USER, team, now));
            seedActivities(mate, TEAMMATE_HABITS.get(i), random, now, false);
            rewardProcessor.process(mate.getId());
        }
        // Same rules as a real account: finished goals, streak and saving badges are worked out from the entries
        rewardProcessor.process(you.getId());

        UserPrincipal principal = UserPrincipal.create(you);
        log.info("Created demo account {}", you.getUsername());
        return AuthResponse.builder()
                .accessToken(tokenProvider.generateAccessToken(principal))
                .refreshToken(tokenProvider.generateRefreshToken(principal))
                .userId(you.getId())
                .username(you.getUsername())
                .email(you.getEmail())
                .role(you.getRole().name())
                .organizationId(team.getId())
                .organizationName(team.getName())
                .demo(true)
                .build();
    }

    /** Deletes demo accounts (with their entries, goals and badges) and their teams once they are a day old. */
    @Scheduled(fixedDelayString = "PT1H", initialDelayString = "${app.demo.cleanup-initial-delay:PT10M}")
    @Transactional
    public void deleteExpiredDemoAccounts() {
        List<User> expired = userRepository.findByProviderAndCreatedAtBefore(AuthProvider.DEMO, LocalDateTime.now().minus(LIFETIME));
        if (expired.isEmpty()) {
            return;
        }
        Set<Long> teams = new HashSet<>();
        for (User user : expired) {
            if (user.getOrganization() != null) {
                teams.add(user.getOrganization().getId());
            }
        }
        // Entries, goals, badges and reset tokens go with the user (ON DELETE CASCADE)
        userRepository.deleteAllInBatch(expired);
        for (Long teamId : teams) {
            if (userRepository.countByOrganizationId(teamId) == 0) {
                organizationRepository.deleteById(teamId);
            }
        }
        log.info("Deleted {} expired demo accounts", expired.size());
    }

    private User demoUser(String username, Role role, Organization team, LocalDateTime now) {
        return User.builder()
                .username(username)
                .email(username + EMAIL_DOMAIN)
                .password(null) // no password, so the account can't be signed in to again
                .role(role)
                .provider(AuthProvider.DEMO)
                .enabled(true)
                .emailNotifications(false)
                .organization(team)
                .createdAt(now)
                .build();
    }

    /**
     * A believable month: commutes on weekdays (mostly the usual way, sometimes the fallback),
     * lunch and dinner, the day's electricity and the odd bit of shopping. The most recent run of
     * days is complete so the account has a live streak.
     */
    private void seedActivities(User user, Habits habits, Random random, LocalDateTime now, boolean recentStreak) {
        LocalDate today = now.toLocalDate();
        int streakDays = recentStreak ? 12 : 4 + random.nextInt(6);
        List<ActivityLog> logs = new ArrayList<>();

        for (int back = habits.days() - 1; back >= 0; back--) {
            LocalDate day = today.minusDays(back);
            boolean inStreak = back < streakDays;
            if (!inStreak && random.nextDouble() > habits.loggingShare()) {
                continue;
            }
            boolean weekend = day.getDayOfWeek() == DayOfWeek.SATURDAY || day.getDayOfWeek() == DayOfWeek.SUNDAY;

            if (!weekend) {
                String mode = random.nextDouble() < habits.fallbackShare() ? habits.fallbackCommute() : habits.commute();
                double km = round1(habits.commuteKm() * (0.85 + random.nextDouble() * 0.3));
                add(logs, user, ActivityCategory.TRANSPORT, mode, km, day.atTime(8, 40 + random.nextInt(15)), now);
                add(logs, user, ActivityCategory.TRANSPORT, mode, km, day.atTime(18, 20 + random.nextInt(30)), now);
            }

            add(logs, user, ActivityCategory.FOOD, random.nextDouble() < 0.8 ? "MEAL_VEGETARIAN" : "MEAL_VEGAN", 1,
                    day.atTime(13, 10 + random.nextInt(20)), now);
            String dinner = random.nextDouble() < habits.meatShare()
                    ? (random.nextBoolean() ? "MEAL_MEAT" : "MEAL_FISH")
                    : (random.nextDouble() < 0.3 ? "MEAL_VEGAN" : "MEAL_VEGETARIAN");
            add(logs, user, ActivityCategory.FOOD, dinner, 1, day.atTime(20, 30 + random.nextInt(25)), now);

            double kwh = round1(habits.kwhPerDay() * (weekend ? 1.3 : 1.0) * (0.8 + random.nextDouble() * 0.4));
            add(logs, user, ActivityCategory.ELECTRICITY, "ELECTRICITY_GRID", kwh, day.atTime(22, 0), now);

            if (day.getDayOfWeek() == DayOfWeek.SATURDAY) {
                add(logs, user, ActivityCategory.SHOPPING, "SHOPPING_GENERAL", 2 + random.nextInt(4), day.atTime(11, 30), now);
                if (random.nextDouble() < 0.35) {
                    add(logs, user, ActivityCategory.SHOPPING, "SHOPPING_CLOTHING", 1, day.atTime(17, 0), now);
                }
            }
        }
        activityLogRepository.saveAll(logs);
    }

    /** Entries later today haven't happened yet, so they're left out. */
    private void add(List<ActivityLog> logs, User user, ActivityCategory category, String type, double quantity,
                     LocalDateTime when, LocalDateTime now) {
        if (when.isAfter(now)) {
            return;
        }
        logs.add(ActivityLog.builder()
                .user(user)
                .category(category)
                .activityType(type)
                .quantity(quantity)
                .unit(emissionCalculator.getStandardUnit(type))
                .co2e(emissionCalculator.calculateEmission(type, quantity))
                .logDate(when)
                .build());
    }

    /** One goal already finished, and one in progress that the visitor can watch move. */
    private void seedGoals(User user, LocalDate today) {
        goalRepository.save(Goal.builder().user(user).targetReduction(40.0).periodDays(14)
                .startDate(today.minusDays(28)).status(GoalStatus.COMPLETED).build());
        goalRepository.save(Goal.builder().user(user).targetReduction(220.0).periodDays(30)
                .startDate(today.minusDays(9)).status(GoalStatus.ACTIVE).build());
    }

    private String randomTag() {
        StringBuilder sb = new StringBuilder(6);
        for (int i = 0; i < 6; i++) {
            sb.append(ALPHABET[secureRandom.nextInt(ALPHABET.length)]);
        }
        return sb.toString();
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
