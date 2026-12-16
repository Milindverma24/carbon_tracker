package com.carbontrack.listener;

import com.carbontrack.event.ActivityLoggedEvent;
import com.carbontrack.service.rewards.RewardProcessor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Updates goals and badges after an activity is saved. Runs AFTER_COMMIT so the new activity is
 * visible to the queries that evaluate progress.
 */
@Component
@Slf4j
public class ActivityRewardsListener {

    private final RewardProcessor rewardProcessor;

    public ActivityRewardsListener(RewardProcessor rewardProcessor) {
        this.rewardProcessor = rewardProcessor;
    }

    @Async("databaseExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void handleActivityLogged(ActivityLoggedEvent event) {
        Long userId = event.getActivityLog().getUser().getId();
        try {
            rewardProcessor.process(userId);
        } catch (Exception e) {
            log.error("Failed to update rewards for user {}: {}", userId, e.getMessage(), e);
        }
    }
}
