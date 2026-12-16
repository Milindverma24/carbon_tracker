package com.carbontrack.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

@ResponseStatus(HttpStatus.UNAUTHORIZED)
public class TokenRefreshException extends RuntimeException {
    /** The token is accepted for call-site compatibility but never put in the message, so it can't leak into logs. */
    public TokenRefreshException(String token, String message) {
        super(message);
    }
}
