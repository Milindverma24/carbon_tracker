package com.carbontrack.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;

import java.time.Duration;

@Configuration
@Slf4j
public class RedisConfig implements CachingConfigurer {

    private final RedisGuard guard;

    public RedisConfig(RedisGuard guard) {
        this.guard = guard;
    }

    @Bean
    public CacheManager cacheManager(RedisConnectionFactory connectionFactory) {
        RedisCacheConfiguration config = RedisCacheConfiguration.defaultCacheConfig()
                .disableCachingNullValues();

        RedisCacheManager redis = RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(config)
                .withCacheConfiguration("dashboard", config.entryTtl(Duration.ofMinutes(30)))
                .withCacheConfiguration("analytics", config.entryTtl(Duration.ofMinutes(10)))
                .withCacheConfiguration("leaderboard", config.entryTtl(Duration.ofMinutes(15)))
                .build();
        redis.afterPropertiesSet();
        // While Redis is down, skip the cache at once instead of waiting for a timeout on every call.
        return new GuardedCacheManager(redis, guard);
    }

    /** A failed cache call never fails the request: it is reported to the guard and the method runs uncached. */
    @Override
    public CacheErrorHandler errorHandler() {
        return new CacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
                failed("GET", cache, exception);
            }

            @Override
            public void handleCachePutError(RuntimeException exception, Cache cache, Object key, Object value) {
                failed("PUT", cache, exception);
            }

            @Override
            public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
                failed("EVICT", cache, exception);
            }

            @Override
            public void handleCacheClearError(RuntimeException exception, Cache cache) {
                failed("CLEAR", cache, exception);
            }
        };
    }

    private void failed(String operation, Cache cache, RuntimeException exception) {
        log.debug("Redis {} failed for cache '{}': {}", operation, cache.getName(), exception.getMessage());
        guard.failed(exception);
    }
}
