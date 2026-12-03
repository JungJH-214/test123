package com.example.eduhub.notification.config;

import java.util.concurrent.RejectedExecutionHandler;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * 알림 리스너 전용 스레드 풀 (FR-09, 설계 Q7·4절).
 *
 * <p>왜 비동기인가: {@code AFTER_COMMIT} 시점에도 신청 트랜잭션의 커넥션은 반납되기 전이다. 같은 스레드에서 알림 트랜잭션을 열면 커넥션을 하나 더 잡아,
 * 동시 신청이 몰릴 때 모든 스레드가 하나를 쥔 채 두 번째를 기다리는 풀 고갈이 생긴다. 전용 풀에서 실행하면 한 스레드가 커넥션 두 개를 쥐지 않는다.
 *
 * <p>거절 정책: 큐가 가득 차면 WARN 로그를 남기고 버린다(알림 유실은 설계 5절에서 받아들인 한계). {@code CallerRunsPolicy}는 요청 스레드에서
 * 실행해 고갈을 되살리고, {@code AbortPolicy}는 {@code TaskRejectedException}이 커밋 뒤 호출자에게 전파되어 500이 되므로 쓰지
 * 않는다.
 *
 * <p>앱 기본 실행기는 {@code common.config.TaskExecutorConfig}가 따로 둔다. 이 풀은 이름으로만 지정해 쓰고 {@code
 * AsyncConfigurer}는 만들지 않는다.
 */
@Slf4j
@Configuration
@EnableAsync
public class NotificationAsyncConfig {

  public static final String EXECUTOR = "notificationExecutor";

  static final RejectedExecutionHandler DISCARD_WITH_LOG =
      (task, pool) ->
          log.warn(
              "알림 작업 큐가 가득 차 버립니다 (활성 {}, 큐 {})", pool.getActiveCount(), pool.getQueue().size());

  @Bean(name = EXECUTOR)
  public ThreadPoolTaskExecutor notificationExecutor() {
    ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
    executor.setCorePoolSize(2);
    executor.setMaxPoolSize(4);
    executor.setQueueCapacity(500);
    executor.setThreadNamePrefix("notification-");
    executor.setWaitForTasksToCompleteOnShutdown(true);
    executor.setAwaitTerminationSeconds(10);
    executor.setRejectedExecutionHandler(DISCARD_WITH_LOG);
    return executor;
  }
}
