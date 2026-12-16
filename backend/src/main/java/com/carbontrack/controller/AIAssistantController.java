package com.carbontrack.controller;

import com.carbontrack.dto.AIChatRequest;
import com.carbontrack.dto.ApiResponse;
import com.carbontrack.security.RateLimiter;
import com.carbontrack.security.UserPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.*;

@RestController
@RequestMapping("/api/ai")
@Tag(name = "AI Eco-Assistant", description = "Endpoints for interacting with the AI Sustainability chatbot")
@SecurityRequirement(name = "bearerAuth")
@Slf4j
public class AIAssistantController {

    private static final String COHERE_URL = "https://api.cohere.com/v2/chat";
    private static final int MAX_HISTORY = 10;
    private static final String PREAMBLE = """
            You are the assistant inside CarbonMitra, an app where people in India log transport, electricity, \
            food and shopping to track their carbon footprint (in kg CO2e). Answer questions about cutting \
            emissions with practical, specific suggestions that fit everyday life in India where relevant. \
            Keep answers short: a sentence of context, then at most 4 bullet points. Use plain language, \
            give rough numbers when helpful, and say so when something is an estimate. \
            If a question is unrelated to sustainability, briefly say what you can help with instead.""";

    private final String cohereApiKey;
    private final String cohereModel;
    private final RestTemplate restTemplate;
    private final RateLimiter rateLimiter;

    public AIAssistantController(@Value("${cohere.api-key:}") String cohereApiKey,
                                 @Value("${cohere.model:command-a-03-2025}") String cohereModel,
                                 RateLimiter rateLimiter) {
        this.rateLimiter = rateLimiter;
        this.cohereApiKey = cohereApiKey == null ? "" : cohereApiKey.trim();
        this.cohereModel = cohereModel == null || cohereModel.isBlank() ? "command-a-03-2025" : cohereModel.trim();
        // JDK HttpClient keeps the error body on 401 responses (HttpURLConnection drops it).
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofSeconds(30));
        this.restTemplate = new RestTemplate(factory);
    }

    @PostMapping("/chat")
    @Operation(summary = "Chat with the AI Eco-Assistant")
    public ResponseEntity<ApiResponse<Map<String, String>>> chat(@Valid @RequestBody AIChatRequest request,
                                                                 @AuthenticationPrincipal UserPrincipal principal,
                                                                 jakarta.servlet.http.HttpServletRequest httpRequest) {
        // Each reply costs Cohere quota (a trial key allows 1,000 calls a month).
        // Per IP as well, so opening several demo accounts doesn't multiply the allowance.
        rateLimiter.check("ai-user", principal != null ? String.valueOf(principal.getId()) : "anonymous", 30, Duration.ofMinutes(10));
        rateLimiter.check("ai-ip", httpRequest.getRemoteAddr(), 60, Duration.ofMinutes(10));
        if (cohereApiKey == null || cohereApiKey.isBlank() || "your_cohere_api_key_here".equals(cohereApiKey)) {
            log.warn("AI chat requested but COHERE_API_KEY is not configured");
            return reply("The assistant isn't available right now. You can still log activities and see tips on your dashboard.", false);
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(cohereApiKey);

            List<Map<String, String>> messages = new ArrayList<>();
            messages.add(Map.of("role", "system", "content", PREAMBLE));
            List<AIChatRequest.HistoryMessage> history = request.getChatHistory();
            if (history != null && !history.isEmpty()) {
                for (AIChatRequest.HistoryMessage msg : history.subList(Math.max(0, history.size() - MAX_HISTORY), history.size())) {
                    if (msg.getMessage() == null || msg.getMessage().isBlank()) {
                        continue;
                    }
                    String role = "USER".equalsIgnoreCase(msg.getRole()) ? "user" : "assistant";
                    String text = msg.getMessage().length() > 2000 ? msg.getMessage().substring(0, 2000) : msg.getMessage();
                    messages.add(Map.of("role", role, "content", text));
                }
            }
            messages.add(Map.of("role", "user", "content", request.getMessage().trim()));

            Map<String, Object> body = new HashMap<>();
            body.put("model", cohereModel);
            body.put("messages", messages);
            body.put("temperature", 0.4);
            body.put("stream", false);

            @SuppressWarnings("rawtypes")
            ResponseEntity<Map> response = restTemplate.postForEntity(COHERE_URL, new HttpEntity<>(body, headers), Map.class);
            String text = extractText(response.getBody());
            if (response.getStatusCode().is2xxSuccessful() && text != null && !text.isBlank()) {
                return reply(text.trim(), true);
            }
            log.error("Cohere returned no text: HTTP {}", response.getStatusCode());
        } catch (HttpStatusCodeException e) {
            int status = e.getStatusCode().value();
            // Cohere's error body says what is wrong (bad key, unknown model, trial limit); it never contains the key.
            log.error("Cohere rejected the request: HTTP {} model={} body={}", status, cohereModel, abbreviate(e.getResponseBodyAsString()));
            if (status == 429) {
                return reply("The assistant is getting a lot of questions right now. Try again in a minute.", false);
            }
        } catch (Exception e) {
            log.error("Error calling Cohere: {}", e.getMessage());
        }
        return reply("The assistant couldn't answer just now. Try again in a moment.", false);
    }

    /** v2 response: { "message": { "content": [ { "type": "text", "text": "..." } ] } } */
    @SuppressWarnings("rawtypes")
    private static String extractText(Map body) {
        if (body == null || !(body.get("message") instanceof Map message)) {
            return null;
        }
        if (!(message.get("content") instanceof List content)) {
            return null;
        }
        StringBuilder sb = new StringBuilder();
        for (Object item : content) {
            if (item instanceof Map part && part.get("text") instanceof String t) {
                sb.append(t);
            }
        }
        return sb.toString();
    }

    private static String abbreviate(String s) {
        if (s == null) return "";
        return s.length() > 300 ? s.substring(0, 300) + "…" : s;
    }

    private static ResponseEntity<ApiResponse<Map<String, String>>> reply(String text, boolean ok) {
        Map<String, String> data = new HashMap<>();
        data.put("text", text);
        data.put("status", ok ? "ok" : "unavailable");
        return ResponseEntity.ok(ApiResponse.success(ok ? "AI response generated" : "AI assistant unavailable", data));
    }
}
