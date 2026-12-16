package com.carbontrack.dto;

import lombok.Data;
import java.util.List;

@Data
public class AIChatRequest {
    @jakarta.validation.constraints.NotBlank(message = "Message is required")
    @jakarta.validation.constraints.Size(max = 1000, message = "Please keep messages under 1000 characters")
    private String message;
    private List<HistoryMessage> chatHistory;

    @Data
    public static class HistoryMessage {
        private String role; // "USER" or "CHATBOT"
        private String message;
    }
}
