package com.example.eduhub.notification.listener;

import com.example.eduhub.enrollment.event.EnrollmentConfirmedEvent;
import com.example.eduhub.notification.config.NotificationAsyncConfig;
import com.example.eduhub.notification.service.NotificationRecorder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 신청 확정 이벤트를 커밋 뒤에 받아 알림을 기록한다 (FR-09).
 *
 * <p>전용 스레드 풀({@code notificationExecutor})에서 비동기로 실행한다(설계 Q7). 예외는 이제 호출자에게 전파되지 않지만, 로그를 남기려고
 * 잡는다. 두 빈으로 나눈 이유: 예외는 {@code @Transactional} 프록시 바깥에서 잡아야 새 트랜잭션의 커밋 실패까지 잡아 로그로 남길 수 있다. 그래서 이
 * 클래스에는 {@code @Transactional}을 붙이지 않는다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationListener {

  private final NotificationRecorder recorder;

  @Async(NotificationAsyncConfig.EXECUTOR)
  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void on(EnrollmentConfirmedEvent event) {
    try {
      recorder.record(event);
    } catch (RuntimeException e) {
      log.warn("알림 기록 실패: {}", event, e);
    }
  }
}
