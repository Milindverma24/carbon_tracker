package com.carbontrack.security;

import com.carbontrack.config.RedisGuard;
import com.carbontrack.exception.TooManyRequestsException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * Fixed-window rate limiter backed by Redis (INCR + EXPIRE), shared by every backend instance.
 * Keys are hashed so emails and IP addresses are never stored in Redis in plain text.
 * If Redis is unreachable the limits are counted in this instance's memory instead, so they still
 * hold (exactly, on a single instance) and a Redis outage neither locks everyone out nor lifts them.
 * After a failure Redis is skipped for a short while (see {@link RedisGuard}), so requests stay fast.
 */
@Component
@Slf4j
public class RateLimiter {

    private static final String PREFIX = "rl:";
    private static final int LOCAL_MAX_KEYS = 50_000;

    /** Fallback counters while Redis is down: key -> window. */
    private final Map<String, Window> local = new ConcurrentHashMap<>();
    private final StringRedisTemplate redis;
    private final RedisGuard guard;

    public RateLimiter(StringRedisTemplate redis, RedisGuard guard) {
        this.redis = redis;
        this.guard = guard;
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
        if (!guard.available()) {
            checkLocally(redisKey, limit, window);
            return;
        }
        try {
            Long count = redis.opsForValue().increment(redisKey);
            guard.succeeded();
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
            log.debug("Rate limiter falling back to memory ({})", e.getMessage());
            guard.failed(e);
            checkLocally(redisKey, limit, window);
        }
    }

    private void checkLocally(String key, int limit, Duration window) {
        long now = System.currentTimeMillis();
        if (local.size() > LOCAL_MAX_KEYS) {
            local.values().removeIf(w -> w.endsAt <= now);
            if (local.size() > LOCAL_MAX_KEYS) {
                local.clear();
            }
        }
        Window w = local.compute(key, (k, old) ->
                old == null || old.endsAt <= now ? new Window(now + window.toMillis(), 1) : new Window(old.endsAt, old.count + 1));
        if (w.count > limit) {
            long ttl = Math.max(1, (w.endsAt - now + 999) / 1000);
            throw new TooManyRequestsException("Too many attempts. Try again in " + describe(ttl) + ".", ttl);
        }
    }

    private record Window(long endsAt, int count) {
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
