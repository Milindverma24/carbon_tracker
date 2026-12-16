package com.carbontrack.aspect;

import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Aspect
@Component
@Slf4j
public class ExecutionTimeAspect {

    /** Calls slower than this are logged. Set SLOW_LOG_MS to change it. */
    @Value("${app.slow-log-ms:${SLOW_LOG_MS:500}}")
    private long thresholdMs;

    @Around("execution(* com.carbontrack.controller..*(..)) || execution(* com.carbontrack.service..*(..))")
    public Object logExecutionTime(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.currentTimeMillis();
        try {
            return joinPoint.proceed();
        } finally {
            long executionTime = System.currentTimeMillis() - start;
            if (executionTime > thresholdMs) {
                log.info("Slow Execution: {} took {} ms", joinPoint.getSignature().toShortString(), executionTime);
            }
        }
    }
}
