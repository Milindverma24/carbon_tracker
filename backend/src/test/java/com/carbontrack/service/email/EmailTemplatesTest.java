package com.carbontrack.service.email;

import com.carbontrack.dto.WeeklyDigest;
import com.carbontrack.entity.Badge;
import com.carbontrack.entity.BadgeTriggerType;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class EmailTemplatesTest {

    private static final String APP = "https://app.example.com";

    @Test
    void usernamesAreHtmlEscaped() {
        EmailTemplates.Email email = EmailTemplates.welcome("<script>alert(1)</script>", APP);
        assertFalse(email.html().contains("<script>alert(1)</script>"));
        assertTrue(email.html().contains("&lt;script&gt;"));
    }

    @Test
    void passwordResetContainsLinkInHtmlAndText() {
        String url = APP + "/reset-password?token=abc-123";
        EmailTemplates.Email email = EmailTemplates.passwordReset("asha", url, APP);
        assertTrue(email.html().contains("token=abc-123"));
        assertTrue(email.text().contains(url));
        assertEquals("Reset your CarbonMitra password", email.subject());
    }

    @Test
    void weeklyDigestDescribesChange() {
        WeeklyDigest digest = new WeeklyDigest(40.0, 50.0, 6.5, 5, 4, 320, "Sprout", "TRANSPORT",
                List.of("Green Commuter"), "Take the bus.");
        EmailTemplates.Email email = EmailTemplates.weeklyDigest("asha", digest, APP);
        assertTrue(email.html().contains("20% lower than last week"));
        assertTrue(email.html().contains("Green Commuter"));
        assertTrue(email.subject().contains("40.0 kg"));
    }

    @Test
    void badgeEmailListsEveryBadge() {
        Badge a = Badge.builder().name("First Entry").description("Log your first activity")
                .triggerType(BadgeTriggerType.ACTIVITIES_LOGGED).threshold(1.0).points(20).tier("BRONZE").build();
        Badge b = Badge.builder().name("Three in a Row").description("Log three days in a row")
                .triggerType(BadgeTriggerType.STREAK_DAYS).threshold(3.0).points(30).tier("BRONZE").build();
        EmailTemplates.Email email = EmailTemplates.badgesUnlocked("asha", List.of(a, b), 150, "Seedling", APP);
        assertEquals("You earned 2 badges", email.subject());
        assertTrue(email.html().contains("First Entry") && email.html().contains("Three in a Row"));
        assertTrue(email.text().contains("+30 pts"));
    }
}
