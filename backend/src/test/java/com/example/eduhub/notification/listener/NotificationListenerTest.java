package com.example.eduhub.notification.listener;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;

import com.example.eduhub.enrollment.event.ConfirmReason;
import com.example.eduhub.enrollment.event.EnrollmentConfirmedEvent;
import com.example.eduhub.notification.service.NotificationRecorder;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class NotificationListenerTest {

  @Mock NotificationRecorder recorder;
  @InjectMocks NotificationListener listener;

  private final EnrollmentConfirmedEvent event =
      new EnrollmentConfirmedEvent(1L, 7L, 12L, ConfirmReason.APPLIED);

  @Test
  void on_delegatesToRecorder() {
    listener.on(event);

    verify(recorder).record(event);
  }

  @Test
  void on_recorderThrows_doesNotThrow() {
    doThrow(new IllegalStateException("db down")).when(recorder).record(event);

    assertThatCode(() -> listener.on(event)).doesNotThrowAnyException();
  }
}
