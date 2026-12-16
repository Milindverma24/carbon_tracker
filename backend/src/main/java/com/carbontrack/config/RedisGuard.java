package com.carbontrack.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Circuit breaker for Redis. Redis is optional here (rate limits, token revocation and caching
 * all fall back), so once a call fails the app stops using Redis and a background check tries
 * it again every 30 seconds. User requests therefore never wait for a Redis timeout more than
 * once. Redis is also checked at startup, off the request path, which warms up the client
 * (slow on a small instance) and finds a missing Redis before the first visitor does.
 * Logs once when Redis goes away and once when it comes back.
 */
@Component
@Slf4j
public class RedisGuard {

    private final ObjectProvider<RedisConnectionFactory> connectionFactory;
    private final AtomicBoolean down = new AtomicBoolean(false);

    public RedisGuard(ObjectProvider<RedisConnectionFactory> connectionFactory) {
        this.connectionFactory = connectionFactory;
    }

    /** False while Redis is known to be unreachable. */
    public boolean available() {
        return !down.get();
    }

    /** Records a failed Redis call: Redis is skipped until the background check reaches it again. */
    public void failed(Throwable error) {
        if (down.compareAndSet(false, true)) {
            log.warn("Redis is unreachable ({}). Running without it: caching and sign-out token revocation "
                    + "are paused, and rate limits are counted in memory. Checking again every 30 s.", rootMessage(error));
        }
    }

    /** Records a successful Redis call. */
    public void succeeded() {
        if (down.compareAndSet(true, false)) {
            log.info("Redis is reachable again.");
        }
    }

    @EventListener(ApplicationReadyEvent.class)
    public void checkOnStartup() {
        Thread thread = new Thread(this::check, "redis-check");
        thread.setDaemon(true);
        thread.start();
    }

    @Scheduled(fixedDelay = 30_000, initialDelay = 30_000)
    public void recheckWhileDown() {
        if (down.get()) {
            check();
        }
    }

    private void check() {
        RedisConnectionFactory factory = connectionFactory.getIfAvailable();
        if (factory == null) {
            return;
        }
        try (RedisConnection connection = factory.getConnection()) {
            connection.ping();
            succeeded();
        } catch (Exception e) {
            log.debug("Redis check failed: {}", e.getMessage());
            failed(e);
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
