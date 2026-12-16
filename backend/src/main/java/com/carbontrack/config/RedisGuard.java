package com.carbontrack.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Circuit breaker for Redis. Redis is optional here (rate limits, token revocation and caching
 * all fall back), so once a call fails we stop trying for a short cool-off instead of making
 * every request wait for its own connection timeout. Logs once when Redis goes away and once
 * when it comes back, instead of a warning on every request.
 */
@Component
@Slf4j
public class RedisGuard {

    static final Duration COOL_OFF = Duration.ofSeconds(30);

    private final AtomicLong skipUntil = new AtomicLong(0);
    private final AtomicBoolean down = new AtomicBoolean(false);

    /** True unless Redis failed within the last {@link #COOL_OFF}. */
    public boolean available() {
        return System.currentTimeMillis() >= skipUntil.get();
    }

    /** Records a failed Redis call: Redis is skipped for the next {@link #COOL_OFF}. */
    public void failed(Throwable error) {
        skipUntil.set(System.currentTimeMillis() + COOL_OFF.toMillis());
        if (down.compareAndSet(false, true)) {
            log.warn("Redis is unreachable ({}). Running without it: caching and sign-out token revocation "
                    + "are paused, and rate limits are counted in memory. Retrying every {} s.", rootMessage(error), COOL_OFF.toSeconds());
        }
    }

    /** Records a successful Redis call. */
    public void succeeded() {
        if (down.compareAndSet(true, false)) {
            log.info("Redis is reachable again.");
        }
    }

    private static String rootMessage(Throwable error) {
        Throwable cause = error;
        while (cause.getCause() != null && cause.getCause() != cause) {
            cause = cause.getCause();
        }
        String message = cause.getMessage();
        return cause.getClass().getSimpleName() + (message == null ? "" : ": " + message);
    }
}
