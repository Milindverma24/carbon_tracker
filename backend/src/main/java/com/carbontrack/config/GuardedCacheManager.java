package com.carbontrack.config;

import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;

import java.util.Collection;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.function.Supplier;

/**
 * Wraps the Redis cache manager so that, while {@link RedisGuard} says Redis is down, cache
 * reads miss and writes are skipped straight away instead of waiting for Redis to time out.
 * Failures themselves are reported to the guard by the cache error handler in {@link RedisConfig}.
 */
final class GuardedCacheManager implements CacheManager {

    private final CacheManager delegate;
    private final RedisGuard guard;
    private final ConcurrentMap<String, Cache> caches = new ConcurrentHashMap<>();

    GuardedCacheManager(CacheManager delegate, RedisGuard guard) {
        this.delegate = delegate;
        this.guard = guard;
    }

    @Override
    public Cache getCache(String name) {
        return caches.computeIfAbsent(name, n -> {
            Cache cache = delegate.getCache(n);
            return cache == null ? null : new GuardedCache(cache, guard);
        });
    }

    @Override
    public Collection<String> getCacheNames() {
        return delegate.getCacheNames();
    }

    private record GuardedCache(Cache delegate, RedisGuard guard) implements Cache {

        @Override
        public String getName() {
            return delegate.getName();
        }

        @Override
        public Object getNativeCache() {
            return delegate.getNativeCache();
        }

        @Override
        public ValueWrapper get(Object key) {
            return guard.available() ? delegate.get(key) : null;
        }

        @Override
        public <T> T get(Object key, Class<T> type) {
            return guard.available() ? delegate.get(key, type) : null;
        }

        @Override
        public <T> T get(Object key, Callable<T> valueLoader) {
            if (guard.available()) {
                return delegate.get(key, valueLoader);
            }
            try {
                return valueLoader.call();
            } catch (Exception e) {
                throw new ValueRetrievalException(key, valueLoader, e);
            }
        }

        @Override
        public CompletableFuture<?> retrieve(Object key) {
            return guard.available() ? delegate.retrieve(key) : null;
        }

        @Override
        public <T> CompletableFuture<T> retrieve(Object key, Supplier<CompletableFuture<T>> valueLoader) {
            return guard.available() ? delegate.retrieve(key, valueLoader) : valueLoader.get();
        }

        @Override
        public void put(Object key, Object value) {
            if (guard.available()) {
                delegate.put(key, value);
            }
        }

        @Override
        public ValueWrapper putIfAbsent(Object key, Object value) {
            return guard.available() ? delegate.putIfAbsent(key, value) : null;
        }

        @Override
        public void evict(Object key) {
            if (guard.available()) {
                delegate.evict(key);
            }
        }

        @Override
        public boolean evictIfPresent(Object key) {
            return guard.available() && delegate.evictIfPresent(key);
        }

        @Override
        public void clear() {
            if (guard.available()) {
                delegate.clear();
            }
        }

        @Override
        public boolean invalidate() {
            return guard.available() && delegate.invalidate();
        }
    }
}
