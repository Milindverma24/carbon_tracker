package com.carbontrack.security;

import com.carbontrack.exception.TooManyRequestsException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.concurrent.TimeUnit;

/**
 * Fixed-window rate limiter backed by Redis (INCR + EXPIRE), shared by every backend instance.
 * Keys are hashed so emails and IP addresses are never stored in Redis in plain text.
 * If Redis is unreachable the request is allowed: a Redis outage must not lock everyone out.
 */
@Component
@Slf4j
public class RateLimiter {

    private static final String PREFIX = "rl:";
    private final StringRedisTemplate redis;

    public RateLimiter(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /**
     * Counts one hit for {@code bucket}/{@code key}; throws {@link TooManyRequestsException}
     * once more than {@code limit} hits land inside {@code window}.
     */
    public void check(String bucket, String key, int limit, Duration window) {
        if (key == null || key.isBlank()) {
            return;
        }
        String redisKey = PREFIX + bucket + ":" + hash(key.trim().toLowerCase());
        try {
            Long count = redis.opsForValue().increment(redisKey);
            if (count == null) {
                return;
            }
            Long ttl = redis.getExpire(redisKey, TimeUnit.SECONDS);
            if (count == 1L || ttl == null || ttl < 0) {
                redis.expire(redisKey, window);
                ttl = window.toSeconds();
            }
            if (count > limit) {
                throw new TooManyRequestsException("Too many attempts. Try again in " + describe(ttl) + ".", ttl);
            }
        } catch (TooManyRequestsException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Rate limiter unavailable ({}); allowing request", e.getMessage());
        }
    }

    private static String describe(long seconds) {
        if (seconds <= 60) {
            return "a minute";
        }
        long minutes = (seconds + 59) / 60;
        return minutes + " minutes";
    }

    private static String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 16);
        } catch (Exception e) {
            return Integer.toHexString(value.hashCode());
        }
    }
}
