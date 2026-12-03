package com.example.eduhub.common.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.eduhub.notification.config.NotificationAsyncConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class TaskExecutorConfigTest {

  @Autowired private ApplicationContext context;

  @Test
  void defaultExecutor_existsUnderBothNames_andDiffersFromNotificationExecutor() {
    Object byApplicationName = context.getBean("applicationTaskExecutor");
    Object byTaskName = context.getBean("taskExecutor");
    Object notification = context.getBean(NotificationAsyncConfig.EXECUTOR);

    assertThat(byApplicationName).isSameAs(byTaskName);
    assertThat(byApplicationName).isNotSameAs(notification);
  }
}
