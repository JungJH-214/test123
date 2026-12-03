package com.example.eduhub.notification;

import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/** 알림 비동기 처리를 기다리는 테스트 도우미. */
public final class NotificationTestSupport {

  private NotificationTestSupport() {}

  /** 활성 스레드가 0이고 큐가 빌 때까지 50ms 간격으로 최대 10초 기다린다. */
  public static void awaitIdle(ThreadPoolTaskExecutor executor) {
    long deadline = System.nanoTime() + 10_000_000_000L;
    while (System.nanoTime() < deadline) {
      if (executor.getActiveCount() == 0 && executor.getThreadPoolExecutor().getQueue().isEmpty()) {
        return;
      }
      try {
        Thread.sleep(50);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
        throw new AssertionError("알림 풀 대기 중 인터럽트", e);
      }
    }
    throw new AssertionError("10초 안에 알림 풀이 비지 않았다");
  }
}
