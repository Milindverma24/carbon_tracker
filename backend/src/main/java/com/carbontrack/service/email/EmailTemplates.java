package com.carbontrack.service.email;

import com.carbontrack.dto.WeeklyDigest;
import com.carbontrack.entity.Badge;
import org.springframework.web.util.HtmlUtils;

import java.util.List;
import java.util.Locale;

/**
 * Transactional email templates.
 *
 * <p>Email clients (Gmail, Outlook, Apple Mail) ignore most modern CSS, so every template is
 * table-based with inline styles and a system font stack. Every user-supplied value goes
 * through {@link #esc(String)}.
 */
public final class EmailTemplates {

    private EmailTemplates() {
    }

    public record Email(String subject, String html, String text) {
    }

    // Brand palette (matches the web app)
    private static final String CANOPY = "#163A2E";
    private static final String INK = "#14231C";
    private static final String BODY = "#3B4A43";
    private static final String MUTED = "#6B7A73";
    private static final String LINE = "#DCE3DF";
    private static final String MIST = "#F3F6F4";
    private static final String LEAF = "#2F8F5B";
    private static final String TURMERIC = "#E3A21A";
    private static final String TURMERIC_SOFT = "#FDF3DC";

    private static final String FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
    private static final String LOGO_URL = "https://res.cloudinary.com/dngurjsdw/image/upload/v1783233674/carbon_tracker_ojorhq.png";

    // ── Templates ─────────────────────────────────────────────────────────────

    public static Email welcome(String username, String appUrl) {
        String name = esc(username);
        String body = p("Hi " + name + ",")
                + p("Thanks for joining CarbonMitra. You're set up to see what your everyday choices add up to, "
                + "and to watch that number come down.")
                + p("Most people get the clearest picture in their first week. Here's a good way to start:")
                + steps(new String[][]{
                        {"Log today's commute or a meal", "It takes about ten seconds and shows the CO₂e straight away."},
                        {"Set a reduction goal", "Pick a target and a time frame. We'll tell you if you're on track."},
                        {"Come back tomorrow", "Logging on consecutive days builds a streak and earns eco points."}
                })
                + button("Log your first activity", appUrl + "/log-activity");

        String text = "Hi " + username + ",\n\n"
                + "Thanks for joining CarbonMitra.\n\n"
                + "1. Log today's commute or a meal\n"
                + "2. Set a reduction goal\n"
                + "3. Come back tomorrow to start a streak\n\n"
                + "Log your first activity: " + appUrl + "/log-activity\n";

        return new Email("Welcome to CarbonMitra",
                layout("Your account is ready. Here's how to get a useful picture in your first week.",
                        "Welcome to CarbonMitra", body, appUrl, false),
                text + footerText(appUrl, false));
    }

    public static Email passwordReset(String username, String resetUrl, String appUrl) {
        String body = p("Hi " + esc(username) + ",")
                + p("We received a request to reset the password for your CarbonMitra account. "
                + "Use the button below to choose a new one.")
                + button("Choose a new password", resetUrl)
                + note("This link expires in 15 minutes and can only be used once. If you didn't ask for a reset, "
                + "you can ignore this email – your password won't change.")
                + small("If the button doesn't work, paste this link into your browser:<br>"
                + "<a href=\"" + escAttr(resetUrl) + "\" style=\"color:" + CANOPY + ";word-break:break-all;\">"
                + esc(resetUrl) + "</a>");

        String text = "Hi " + username + ",\n\n"
                + "Reset your CarbonMitra password using this link (valid for 15 minutes):\n"
                + resetUrl + "\n\n"
                + "If you didn't ask for a reset, ignore this email.\n";

        return new Email("Reset your CarbonMitra password",
                layout("Use this link to choose a new password. It expires in 15 minutes.",
                        "Reset your password", body, appUrl, true),
                text + footerText(appUrl, true));
    }

    public static Email streakWarning(String username, int streak, String appUrl) {
        String days = streak == 1 ? "1 day" : streak + " days";
        String body = p("Hi " + esc(username) + ",")
                + highlight(String.valueOf(streak), streak == 1 ? "day streak" : "day streak", TURMERIC_SOFT, "#8A5A00")
                + p("You've logged something every day for " + days + ". Nothing's been logged today yet, "
                + "so the streak ends at midnight unless you add an entry.")
                + p("A single entry is enough: a commute, a meal or your electricity reading.")
                + button("Log an activity", appUrl + "/log-activity");

        String text = "Hi " + username + ",\n\n"
                + "You're on a " + days + " streak. Log one activity before midnight to keep it going:\n"
                + appUrl + "/log-activity\n";

        return new Email("Your " + days + " streak ends at midnight",
                layout("Log one activity today to keep your " + days + " streak.",
                        "Keep your streak going", body, appUrl, false),
                text + footerText(appUrl, false));
    }

    public static Email weeklyDigest(String username, WeeklyDigest d, String appUrl) {
        String change;
        String changeColor = MUTED;
        if (d.co2LastWeek() > 0) {
            double pct = (d.co2ThisWeek() - d.co2LastWeek()) / d.co2LastWeek() * 100.0;
            if (Math.abs(pct) < 1) {
                change = "About the same as last week";
            } else if (pct < 0) {
                change = String.format(Locale.ROOT, "%.0f%% lower than last week", Math.abs(pct));
                changeColor = LEAF;
            } else {
                change = String.format(Locale.ROOT, "%.0f%% higher than last week", pct);
                changeColor = "#B4532A";
            }
        } else {
            change = "Your first full week of data";
        }

        StringBuilder body = new StringBuilder();
        body.append(p("Hi " + esc(username) + ", here's how your week went."));
        body.append(statRow(new String[][]{
                {kg(d.co2ThisWeek()), "logged this week"},
                {kg(d.carbonAvoided()), "avoided with greener choices"},
                {d.activeDays() + " / 7", "days logged"}
        }));
        body.append("<p style=\"margin:4px 0 24px;font:600 14px/1.5 " + FONT + ";color:" + changeColor + ";\">")
                .append(esc(change)).append("</p>");

        body.append(rewardStrip(d.points(), d.levelName(), d.currentStreak()));

        if (d.newBadges() != null && !d.newBadges().isEmpty()) {
            body.append(p("<strong style=\"color:" + INK + ";\">New this week:</strong> "
                    + esc(String.join(", ", d.newBadges()))));
        }
        if (d.topCategory() != null && d.tip() != null) {
            body.append(note("<strong>" + esc(capitalize(d.topCategory())) + "</strong> was your largest source this week. "
                    + esc(d.tip())));
        }
        body.append(button("See your full report", appUrl + "/analytics"));

        String text = "Hi " + username + ", here's your week on CarbonMitra.\n\n"
                + "Logged: " + kg(d.co2ThisWeek()) + " CO2e (" + change + ")\n"
                + "Avoided: " + kg(d.carbonAvoided()) + " CO2e\n"
                + "Days logged: " + d.activeDays() + "/7\n"
                + "Eco points: " + d.points() + " (" + d.levelName() + ")\n"
                + "Current streak: " + d.currentStreak() + " days\n\n"
                + "Full report: " + appUrl + "/analytics\n";

        return new Email("Your week: " + kg(d.co2ThisWeek()) + " CO₂e logged",
                layout(change + ". " + d.activeDays() + " of 7 days logged.", "Your weekly summary",
                        body.toString(), appUrl, false),
                text + footerText(appUrl, false));
    }

    public static Email badgesUnlocked(String username, List<Badge> badges, int totalPoints, String levelName, String appUrl) {
        boolean single = badges.size() == 1;
        String heading = single ? "You earned " + badges.get(0).getName() : "You earned " + badges.size() + " badges";

        StringBuilder rows = new StringBuilder();
        int earnedPoints = 0;
        for (Badge badge : badges) {
            int pts = badge.getPoints() != null ? badge.getPoints() : 0;
            earnedPoints += pts;
            rows.append(badgeRow(badge.getName(), badge.getDescription(), badge.getTier(), pts));
        }

        String body = p("Nice work, " + esc(username) + ".")
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"border-collapse:collapse;margin:8px 0 24px;\">"
                + rows + "</table>"
                + rewardStrip(totalPoints, levelName, -1)
                + button("See all badges", appUrl + "/rewards");

        StringBuilder text = new StringBuilder("Nice work, " + username + ".\n\n");
        for (Badge badge : badges) {
            text.append("- ").append(badge.getName()).append(": ").append(badge.getDescription())
                    .append(" (+").append(badge.getPoints()).append(" pts)\n");
        }
        text.append("\nYou now have ").append(totalPoints).append(" eco points (").append(levelName).append(").\n")
                .append(appUrl).append("/rewards\n");

        return new Email(heading,
                layout("+" + earnedPoints + " eco points. You're now at " + totalPoints + ".", heading,
                        body, appUrl, false),
                text + footerText(appUrl, false));
    }

    // ── Layout & building blocks ──────────────────────────────────────────────

    private static String layout(String preheader, String heading, String content, String appUrl, boolean transactional) {
        return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"UTF-8\">"
                + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<meta name=\"color-scheme\" content=\"light\"><meta name=\"supported-color-schemes\" content=\"light\">"
                + "<title>" + esc(heading) + "</title></head>"
                + "<body style=\"margin:0;padding:0;background:" + MIST + ";\">"
                // Hidden preview text shown in the inbox list
                + "<div style=\"display:none;max-height:0;overflow:hidden;opacity:0;\">" + esc(preheader)
                + "&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:" + MIST + ";\">"
                + "<tr><td align=\"center\" style=\"padding:32px 16px;\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:560px;\">"
                // Header
                + "<tr><td style=\"background:" + CANOPY + ";border-radius:14px 14px 0 0;padding:22px 32px;\">"
                + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\"><tr>"
                + "<td style=\"vertical-align:middle;padding-right:10px;\"><img src=\"" + LOGO_URL + "\" width=\"28\" height=\"28\" alt=\"\" style=\"display:block;border:0;\"></td>"
                + "<td style=\"vertical-align:middle;font:700 17px/1 " + FONT + ";color:#FFFFFF;letter-spacing:-0.2px;\">CarbonMitra</td>"
                + "</tr></table></td></tr>"
                // Body
                + "<tr><td style=\"background:#FFFFFF;padding:36px 32px 28px;border-left:1px solid " + LINE + ";border-right:1px solid " + LINE + ";\">"
                + "<h1 style=\"margin:0 0 20px;font:700 24px/1.25 " + FONT + ";color:" + INK + ";letter-spacing:-0.3px;\">" + esc(heading) + "</h1>"
                + content
                + "</td></tr>"
                // Footer
                + "<tr><td style=\"background:#FFFFFF;border:1px solid " + LINE + ";border-top:0;border-radius:0 0 14px 14px;padding:20px 32px 24px;\">"
                + "<p style=\"margin:0;font:400 12px/1.6 " + FONT + ";color:" + MUTED + ";\">"
                + (transactional
                ? "You're receiving this because a password reset was requested for your CarbonMitra account."
                : "You're receiving this because you have a CarbonMitra account. "
                + "<a href=\"" + escAttr(appUrl) + "/profile\" style=\"color:" + MUTED + ";text-decoration:underline;\">Manage email preferences</a>.")
                + "</p></td></tr>"
                + "</table></td></tr></table></body></html>";
    }

    private static String p(String html) {
        return "<p style=\"margin:0 0 16px;font:400 15px/1.6 " + FONT + ";color:" + BODY + ";\">" + html + "</p>";
    }

    private static String small(String html) {
        return "<p style=\"margin:16px 0 0;font:400 12px/1.6 " + FONT + ";color:" + MUTED + ";\">" + html + "</p>";
    }

    private static String note(String html) {
        return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:8px 0 20px;\">"
                + "<tr><td style=\"background:" + MIST + ";border-left:3px solid " + CANOPY + ";border-radius:4px;padding:14px 16px;"
                + "font:400 14px/1.55 " + FONT + ";color:" + BODY + ";\">" + html + "</td></tr></table>";
    }

    private static String button(String label, String url) {
        return "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:24px 0 8px;\"><tr>"
                + "<td style=\"background:" + CANOPY + ";border-radius:8px;\">"
                + "<a href=\"" + escAttr(url) + "\" style=\"display:inline-block;padding:13px 24px;font:600 15px/1 " + FONT
                + ";color:#FFFFFF;text-decoration:none;border-radius:8px;\">" + esc(label) + "</a>"
                + "</td></tr></table>";
    }

    private static String steps(String[][] items) {
        StringBuilder sb = new StringBuilder("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:4px 0 8px;\">");
        for (int i = 0; i < items.length; i++) {
            sb.append("<tr><td width=\"36\" valign=\"top\" style=\"padding:10px 0;\">")
                    .append("<div style=\"width:26px;height:26px;border-radius:13px;background:").append(MIST)
                    .append(";border:1px solid ").append(LINE).append(";text-align:center;font:700 13px/26px ").append(FONT)
                    .append(";color:").append(CANOPY).append(";\">").append(i + 1).append("</div></td>")
                    .append("<td valign=\"top\" style=\"padding:10px 0;").append(i < items.length - 1 ? "border-bottom:1px solid " + LINE + ";" : "").append("\">")
                    .append("<div style=\"font:600 15px/1.4 ").append(FONT).append(";color:").append(INK).append(";\">").append(esc(items[i][0])).append("</div>")
                    .append("<div style=\"font:400 14px/1.5 ").append(FONT).append(";color:").append(MUTED).append(";margin-top:2px;\">").append(esc(items[i][1])).append("</div>")
                    .append("</td></tr>");
        }
        return sb.append("</table>").toString();
    }

    private static String statRow(String[][] stats) {
        StringBuilder sb = new StringBuilder("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:8px 0 12px;border:1px solid "
                + LINE + ";border-radius:10px;border-collapse:separate;\"><tr>");
        for (int i = 0; i < stats.length; i++) {
            sb.append("<td width=\"").append(100 / stats.length).append("%\" valign=\"top\" style=\"padding:16px 14px;")
                    .append(i > 0 ? "border-left:1px solid " + LINE + ";" : "").append("\">")
                    .append("<div style=\"font:700 20px/1.2 ").append(FONT).append(";color:").append(INK).append(";\">").append(esc(stats[i][0])).append("</div>")
                    .append("<div style=\"font:400 12px/1.4 ").append(FONT).append(";color:").append(MUTED).append(";margin-top:4px;\">").append(esc(stats[i][1])).append("</div>")
                    .append("</td>");
        }
        return sb.append("</tr></table>").toString();
    }

    private static String highlight(String value, String label, String bg, String fg) {
        return "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:4px 0 20px;\"><tr>"
                + "<td style=\"background:" + bg + ";border-radius:10px;padding:14px 20px;\">"
                + "<span style=\"font:700 30px/1 " + FONT + ";color:" + fg + ";\">" + esc(value) + "</span>"
                + "<span style=\"font:600 14px/1 " + FONT + ";color:" + fg + ";padding-left:8px;\">" + esc(label) + "</span>"
                + "</td></tr></table>";
    }

    private static String rewardStrip(int points, String levelName, int streak) {
        String streakCell = streak >= 0
                ? "<td style=\"padding:12px 16px;border-left:1px solid #F1DDAA;font:400 13px/1.4 " + FONT + ";color:#6B4A00;\">"
                + "<strong style=\"font-size:16px;color:#5A3D00;\">" + streak + "</strong> day streak</td>"
                : "";
        return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:0 0 20px;background:" + TURMERIC_SOFT
                + ";border-radius:10px;\"><tr>"
                + "<td style=\"padding:12px 16px;font:400 13px/1.4 " + FONT + ";color:#6B4A00;\">"
                + "<strong style=\"font-size:16px;color:#5A3D00;\">" + String.format(Locale.ROOT, "%,d", points) + "</strong> eco points</td>"
                + "<td style=\"padding:12px 16px;border-left:1px solid #F1DDAA;font:400 13px/1.4 " + FONT + ";color:#6B4A00;\">"
                + "Level: <strong style=\"color:#5A3D00;\">" + esc(levelName) + "</strong></td>"
                + streakCell
                + "</tr></table>";
    }

    private static String badgeRow(String name, String description, String tier, int points) {
        String dot = switch (tier == null ? "" : tier) {
            case "GOLD" -> TURMERIC;
            case "SILVER" -> "#9AA7A1";
            default -> "#B8794A";
        };
        return "<tr><td style=\"padding:12px 0;border-bottom:1px solid " + LINE + ";\" width=\"22\" valign=\"top\">"
                + "<div style=\"width:12px;height:12px;border-radius:6px;background:" + dot + ";margin-top:4px;\"></div></td>"
                + "<td style=\"padding:12px 0;border-bottom:1px solid " + LINE + ";\">"
                + "<div style=\"font:600 15px/1.4 " + FONT + ";color:" + INK + ";\">" + esc(name) + "</div>"
                + "<div style=\"font:400 13px/1.5 " + FONT + ";color:" + MUTED + ";\">" + esc(description) + "</div></td>"
                + "<td align=\"right\" valign=\"top\" style=\"padding:12px 0;border-bottom:1px solid " + LINE + ";font:600 14px/1.4 "
                + FONT + ";color:#8A5A00;white-space:nowrap;\">+" + points + " pts</td></tr>";
    }

    private static String footerText(String appUrl, boolean transactional) {
        return transactional
                ? "\n--\nCarbonMitra\n"
                : "\n--\nCarbonMitra\nManage email preferences: " + appUrl + "/profile\n";
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    static String esc(String value) {
        return value == null ? "" : HtmlUtils.htmlEscape(value, "UTF-8");
    }

    private static String escAttr(String value) {
        return esc(value).replace("\"", "&quot;");
    }

    public static String kg(double value) {
        if (value >= 100) {
            return String.format(Locale.ROOT, "%,.0f kg", value);
        }
        return String.format(Locale.ROOT, "%.1f kg", value);
    }

    private static String capitalize(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        String lower = value.toLowerCase(Locale.ROOT);
        return Character.toUpperCase(lower.charAt(0)) + lower.substring(1);
    }
}
