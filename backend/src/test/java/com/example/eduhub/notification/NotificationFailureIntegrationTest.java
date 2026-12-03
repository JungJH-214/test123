package com.example.eduhub.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

import com.example.eduhub.course.domain.Course;
import com.example.eduhub.course.domain.CourseSession;
import com.example.eduhub.course.repository.CourseRepository;
import com.example.eduhub.course.repository.CourseSessionRepository;
import com.example.eduhub.enrollment.event.ConfirmReason;
import com.example.eduhub.enrollment.event.EnrollmentConfirmedEvent;
import com.example.eduhub.enrollment.repository.EnrollmentRepository;
import com.example.eduhub.enrollment.service.EnrollmentCommandService;
import com.example.eduhub.notification.repository.NotificationRepository;
import com.example.eduhub.notification.service.NotificationRecorder;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.ActiveProfiles;

/** 알림 기록이 실패해도 커밋된 신청은 유지되고 enroll은 예외 없이 끝나야 한다. @Transactional을 붙이지 않는다. */
@SpringBootTest
@ActiveProfiles("test")
class NotificationFailureIntegrationTest {

  private static final Long EMP_A = 9001L;

  @MockBean private NotificationRecorder notificationRecorder;

  @Autowired private EnrollmentCommandService enrollmentCommandService;
  @Autowired private CourseRepository courseRepository;
  @Autowired private CourseSessionRepository courseSessionRepository;
  @Autowired private EnrollmentRepository enrollmentRepository;
  @Autowired private NotificationRepository notificationRepository;

  @BeforeEach
  @AfterEach
  void cleanUp() {
    notificationRepository.deleteAll();
    enrollmentRepository.deleteAll();
    courseSessionRepository.deleteAll();
    courseRepository.deleteAll();
  }

  @Test
  void recorderFails_enrollStillCommitted() throws InterruptedException {
    AtomicReference<String> threadName = new AtomicReference<>();
    CountDownLatch called = new CountDownLatch(1);
    doAnswer(
            invocation -> {
              threadName.set(Thread.currentThread().getName());
              called.countDown();
              throw new RuntimeException("기록 실패");
            })
        .when(notificationRecorder)
        .record(any(EnrollmentConfirmedEvent.class));
    Course course = courseRepository.save(Course.create("알림 실패 과정", "개발", null));
    LocalDate startDate = LocalDate.now(ZoneId.of("Asia/Seoul")).plusDays(30);
    Long sessionId =
        courseSessionRepository.save(CourseSession.create(course, startDate, "본사", 2)).getId();

    assertThatCode(() -> enrollmentCommandService.enroll(sessionId, EMP_A))
        .doesNotThrowAnyException();

    assertThat(enrollmentRepository.findBySessionIdAndEmployeeIdIn(sessionId, Arrays.asList(EMP_A)))
        .hasSize(1);
    assertThat(notificationRepository.findByEmployeeId(EMP_A)).isEmpty();
    ArgumentCaptor<EnrollmentConfirmedEvent> captor =
        ArgumentCaptor.forClass(EnrollmentConfirmedEvent.class);
    verify(notificationRecorder, timeout(5000).times(1)).record(captor.capture());
    assertThat(called.await(5, TimeUnit.SECONDS)).isTrue();
    assertThat(threadName.get()).startsWith("notification-");
    assertThat(captor.getValue().getReason()).isEqualTo(ConfirmReason.APPLIED);
    assertThat(captor.getValue().getEmployeeId()).isEqualTo(EMP_A);
    assertThat(captor.getValue().getSessionId()).isEqualTo(sessionId);
  }
}
