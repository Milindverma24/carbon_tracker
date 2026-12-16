package com.carbontrack.service.impl;

import com.carbontrack.dto.WeeklyDigest;
import com.carbontrack.entity.Badge;
import com.carbontrack.entity.User;
import com.carbontrack.service.EmailService;
import com.carbontrack.service.email.EmailTemplates;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Sends email through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 *
 * <p>Without RESEND_API_KEY the email is written to the log instead, which is handy locally.
 * Note: Resend's shared sender (onboarding@resend.dev) can only deliver to the address that owns
 * the Resend account – verify a domain and set RESEND_FROM_EMAIL to reach real users.
 */
@Service
@Lazy
@Slf4j
public class EmailServiceImpl implements EmailService {

    private static final URI RESEND_URI = URI.create("https://api.resend.com/emails");
    private static final int MAX_ATTEMPTS = 3;

    private final String apiKey;
    private final String fromAddress;
    private final String appUrl;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public EmailServiceImpl(@Value("${resend.api-key:}") String apiKey,
                            @Value("${resend.from-email:onboarding@resend.dev}") String fromEmail,
                            @Value("${resend.from-name:CarbonMitra}") String fromName,
                            @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl,
                            ObjectMapper objectMapper) {
        this.apiKey = apiKey;
        this.fromAddress = fromName + " <" + fromEmail + ">";
        String firstUrl = frontendUrl.split(",")[0].trim();
        this.appUrl = firstUrl.endsWith("/") ? firstUrl.substring(0, firstUrl.length() - 1) : firstUrl;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
        log.info("Email service ready (Resend). Sender: {}, app URL: {}, API key configured: {}",
                fromEmail, appUrl, apiKey != null && !apiKey.isBlank());
    }

    @Override
    @Async("emailExecutor")
    public void sendWelcomeEmail(User user) {
        send(user.getEmail(), EmailTemplates.welcome(user.getUsername(), appUrl), false);
    }

    @Override
    @Async("emailExecutor")
    public void sendPasswordResetEmail(User user, String token) {
        String resetUrl = appUrl + "/reset-password?token=" + token;
        // Sensitive: never write the content (it contains the reset link) to production logs
        send(user.getEmail(), EmailTemplates.passwordReset(user.getUsername(), resetUrl, appUrl), true);
    }

    @Override
    @Async("emailExecutor")
    public void sendStreakWarningEmail(User user, int currentStreak) {
        send(user.getEmail(), EmailTemplates.streakWarning(user.getUsername(), currentStreak, appUrl), false);
    }

    @Override
    @Async("emailExecutor")
    public void sendWeeklyDigestEmail(User user, WeeklyDigest digest) {
        send(user.getEmail(), EmailTemplates.weeklyDigest(user.getUsername(), digest, appUrl), false);
    }

    @Override
    @Async("emailExecutor")
    public void sendBadgeUnlockedEmail(User user, List<Badge> badges, int totalPoints, String levelName) {
        if (badges == null || badges.isEmpty()) {
            return;
        }
        send(user.getEmail(), EmailTemplates.badgesUnlocked(user.getUsername(), badges, totalPoints, levelName, appUrl), false);
    }

    private void send(String to, EmailTemplates.Email email, boolean sensitive) {
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("RESEND_API_KEY not set – email '{}' to {} was not sent.", email.subject(), to);
            if (!sensitive || log.isDebugEnabled()) {
                log.info("Email preview (plain text):\n{}", email.text());
            }
            return;
        }

        String body;
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("from", fromAddress);
            payload.put("to", List.of(to));
            payload.put("subject", email.subject());
            payload.put("html", email.html());
            payload.put("text", email.text());
            body = objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            log.error("Could not build email payload for {}: {}", to, e.getMessage());
            return;
        }

        HttpRequest request = HttpRequest.newBuilder(RESEND_URI)
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                .build();

        long backoffMs = 1000;
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                int status = response.statusCode();
                if (status >= 200 && status < 300) {
                    log.info("Email '{}' sent to {}", email.subject(), to);
                    return;
                }
                // 4xx (except rate limiting) won't succeed on retry: bad sender domain, invalid address, etc.
                boolean retryable = status == 429 || status >= 500;
                log.warn("Resend rejected email '{}' to {} (HTTP {}): {}", email.subject(), to, status, response.body());
                if (!retryable) {
                    return;
                }
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                return;
            } catch (Exception e) {
                log.warn("Error sending email to {} (attempt {}/{}): {}", to, attempt, MAX_ATTEMPTS, e.getMessage());
            }
            if (attempt < MAX_ATTEMPTS) {
                try {
                    Thread.sleep(backoffMs);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    return;
                }
                backoffMs *= 2;
            }
        }
        log.error("Giving up on email '{}' to {} after {} attempts", email.subject(), to, MAX_ATTEMPTS);
    }
}
