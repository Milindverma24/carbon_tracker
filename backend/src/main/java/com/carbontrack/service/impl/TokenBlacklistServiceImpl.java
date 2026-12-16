package com.carbontrack.service.impl;

import com.carbontrack.config.RedisGuard;
import com.carbontrack.service.TokenBlacklistService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class TokenBlacklistServiceImpl implements TokenBlacklistService {

    private final StringRedisTemplate redisTemplate;
    private final RedisGuard guard;
    private static final String BLACKLIST_PREFIX = "jwt:blacklist:";

    public TokenBlacklistServiceImpl(StringRedisTemplate redisTemplate, RedisGuard guard) {
        this.redisTemplate = redisTemplate;
        this.guard = guard;
    }

    @Override
    public void blacklistToken(String token, long expirationMs) {
        if (token != null && expirationMs > 0) {
            if (!guard.available()) {
                log.warn("Redis is unavailable, so a signed-out token could not be revoked. It stays valid until it expires.");
                return;
            }
            try {
                redisTemplate.opsForValue().set(
                        BLACKLIST_PREFIX + token,
                        "true",
                        expirationMs,
                        TimeUnit.MILLISECONDS
                );
                guard.succeeded();
            } catch (Exception e) {
                log.warn("Redis is unavailable, so a signed-out token could not be revoked. It stays valid until it expires.");
                guard.failed(e);
            }
        }
    }

    @Override
    public boolean isTokenBlacklisted(String token) {
        if (token == null || !guard.available()) {
            return false;
        }
        try {
            boolean revoked = Boolean.TRUE.equals(redisTemplate.hasKey(BLACKLIST_PREFIX + token));
            guard.succeeded();
            return revoked;
        } catch (Exception e) {
            log.debug("Token revocation check skipped, Redis unavailable: {}", e.getMessage());
            guard.failed(e);
            return false;
        }
    }
}
