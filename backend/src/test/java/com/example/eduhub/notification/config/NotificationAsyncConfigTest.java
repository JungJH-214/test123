package com.example.eduhub.notification.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.util.concurrent.ThreadPoolExecutor;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

class NotificationAsyncConfigTest {

  @Test
  void rejectionHandler_discardsWithoutThrowing() {
    ThreadPoolExecutor pool =
        new ThreadPoolExecutor(
            1,
            1,
            0L,
            java.util.concurrent.TimeUnit.SECONDS,
            new java.util.concurrent.LinkedBlockingQueue<>(1));
    try {
      assertThatCode(
              () -> NotificationAsyncConfig.DISCARD_WITH_LOG.rejectedExecution(() -> {}, pool))
          .doesNotThrowAnyException();
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  void executorBean_hasConfiguredPoolSettings() {
    ThreadPoolTaskExecutor executor = new NotificationAsyncConfig().notificationExecutor();
    executor.initialize();
    try {
      assertThat(executor.getCorePoolSize()).isEqualTo(2);
      assertThat(executor.getMaxPoolSize()).isEqualTo(4);
      assertThat(executor.getThreadPoolExecutor().getQueue().remainingCapacity()).isEqualTo(500);
      assertThat(executor.getThreadNamePrefix()).isEqualTo("notification-");
    } finally {
      executor.shutdown();
    }
  }
}
