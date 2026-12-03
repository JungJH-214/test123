package com.example.eduhub.common.config;

import org.springframework.boot.task.TaskExecutorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * 앱 기본 실행기 (FR-09 설계 4절 개정 2).
 *
 * <p>Boot 2.7의 {@code applicationTaskExecutor}는 {@code Executor} 빈이 하나도 없을 때만 자동 생성된다. 알림 전용 풀이 생기면
 * 기본 실행기가 사라져 이름 없는 {@code @Async}와 MVC 비동기 처리가 알림 풀을 쓰게 된다. 그래서 Boot 자동 설정과 같은 모양으로 직접 선언한다.
 * {@code TaskExecutorBuilder}가 {@code spring.task.execution.*} 설정을 따른다. {@code @Primary}는 붙이지 않는다.
 */
@Configuration
public class TaskExecutorConfig {

  @Lazy
  @Bean(name = {"applicationTaskExecutor", "taskExecutor"})
  public ThreadPoolTaskExecutor applicationTaskExecutor(TaskExecutorBuilder builder) {
    return builder.build();
  }
}
