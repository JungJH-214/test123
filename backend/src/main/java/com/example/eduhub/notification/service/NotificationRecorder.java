package com.example.eduhub.notification.service;

import com.example.eduhub.enrollment.event.EnrollmentConfirmedEvent;
import com.example.eduhub.notification.domain.Notification;
import com.example.eduhub.notification.domain.NotificationType;
import com.example.eduhub.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 알림을 저장한다 (FR-09).
 *
 * <p>리스너가 별도 스레드에서 돌아 이 스레드에는 진행 중인 트랜잭션이 없으므로, 기본 전파({@code REQUIRED})로도 항상 새 트랜잭션이 열린다. 같은 스레드에서
 * 끝난 트랜잭션에 참여하지 않으려던 {@code REQUIRES_NEW}는 이제 필요 없다(설계 4절).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationRecorder {

  private final NotificationRepository notificationRepository;

  @Transactional
  public void record(EnrollmentConfirmedEvent event) {
    NotificationType type = NotificationType.from(event.getReason());
    String message = messageOf(type, event.getSessionId());
    notificationRepository.save(Notification.create(event.getEmployeeId(), type, message));
    log.info(
        "알림 기록: type={}, employeeId={}, enrollmentId={}, sessionId={}",
        type,
        event.getEmployeeId(),
        event.getEnrollmentId(),
        event.getSessionId());
  }

  static String messageOf(NotificationType type, Long sessionId) {
    if (type == NotificationType.WAITING_PROMOTED) {
      return "회차 " + sessionId + " 대기에서 신청이 확정되었습니다.";
    }
    return "회차 " + sessionId + " 신청이 확정되었습니다.";
  }
}
