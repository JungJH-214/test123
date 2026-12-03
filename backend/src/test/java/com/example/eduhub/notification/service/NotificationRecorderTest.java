package com.example.eduhub.notification.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

import com.example.eduhub.enrollment.event.ConfirmReason;
import com.example.eduhub.enrollment.event.EnrollmentConfirmedEvent;
import com.example.eduhub.notification.domain.Notification;
import com.example.eduhub.notification.domain.NotificationType;
import com.example.eduhub.notification.repository.NotificationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class NotificationRecorderTest {

  @Mock NotificationRepository notificationRepository;
  @InjectMocks NotificationRecorder recorder;

  @Test
  void record_applied_savesEnrollmentConfirmed() {
    recorder.record(new EnrollmentConfirmedEvent(1L, 7L, 12L, ConfirmReason.APPLIED));

    Notification saved = captureSaved();
    assertThat(saved.getEmployeeId()).isEqualTo(7L);
    assertThat(saved.getType()).isEqualTo(NotificationType.ENROLLMENT_CONFIRMED);
    assertThat(saved.getMessage()).isEqualTo("회차 12 신청이 확정되었습니다.");
  }

  @Test
  void record_promoted_savesWaitingPromoted() {
    recorder.record(new EnrollmentConfirmedEvent(2L, 8L, 12L, ConfirmReason.PROMOTED));

    Notification saved = captureSaved();
    assertThat(saved.getEmployeeId()).isEqualTo(8L);
    assertThat(saved.getType()).isEqualTo(NotificationType.WAITING_PROMOTED);
    assertThat(saved.getMessage()).isEqualTo("회차 12 대기에서 신청이 확정되었습니다.");
  }

  private Notification captureSaved() {
    ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
    verify(notificationRepository).save(captor.capture());
    return captor.getValue();
  }
}
