package com.example.eduhub.notification;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.eduhub.course.domain.Course;
import com.example.eduhub.course.domain.CourseSession;
import com.example.eduhub.course.repository.CourseRepository;
import com.example.eduhub.course.repository.CourseSessionRepository;
import com.example.eduhub.enrollment.dto.EnrollmentResponse;
import com.example.eduhub.enrollment.repository.EnrollmentRepository;
import com.example.eduhub.enrollment.service.EnrollmentCommandService;
import com.example.eduhub.notification.domain.Notification;
import com.example.eduhub.notification.domain.NotificationType;
import com.example.eduhub.notification.repository.NotificationRepository;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * FR-09 커밋·롤백 통합 테스트(H2). 클래스·메서드에 @Transactional을 붙이지 않는다. 붙이면 커밋이 없어 AFTER_COMMIT 리스너가 실행되지 않는다.
 */
@SpringBootTest
@ActiveProfiles("test")
class NotificationIntegrationTest {

  // 다른 통합 테스트의 사원 ID와 겹치지 않는 값(비동기 알림이 섞이지 않게 한다)
  private static final Long EMP_A = 9001L;
  private static final Long EMP_B = 9002L;
  private static final Long EMP_C = 9003L;

  @Autowired private EnrollmentCommandService enrollmentCommandService;
  @Autowired private CourseRepository courseRepository;
  @Autowired private CourseSessionRepository courseSessionRepository;
  @Autowired private EnrollmentRepository enrollmentRepository;
  @Autowired private NotificationRepository notificationRepository;
  @Autowired private PlatformTransactionManager transactionManager;

  @BeforeEach
  @AfterEach
  void cleanUp() {
    notificationRepository.deleteAll();
    enrollmentRepository.deleteAll();
    courseSessionRepository.deleteAll();
    courseRepository.deleteAll();
  }

  /** 비동기 리스너 결과를 100ms 간격으로 최대 5초 기다린다. 시간이 지나면 마지막 결과를 돌려주어 단언이 실패하게 한다. */
  private List<Notification> awaitNotifications(Long employeeId, int expected) {
    List<Notification> found = notificationRepository.findByEmployeeId(employeeId);
    long deadline = System.currentTimeMillis() + 5000;
    while (found.size() != expected && System.currentTimeMillis() < deadline) {
      try {
        Thread.sleep(100);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
        break;
      }
      found = notificationRepository.findByEmployeeId(employeeId);
    }
    return found;
  }

  @Test
  void enroll_confirmed_savesOneNotification() {
    Long sessionId = saveSession(2);

    EnrollmentResponse response = enrollmentCommandService.enroll(sessionId, EMP_A);

    List<Notification> notifications = awaitNotifications(EMP_A, 1);
    assertThat(notifications).hasSize(1);
    assertThat(notifications.get(0).getType()).isEqualTo(NotificationType.ENROLLMENT_CONFIRMED);
    assertThat(notifications.get(0).getEmployeeId()).isEqualTo(EMP_A);
    assertThat(notifications.get(0).getMessage()).contains(String.valueOf(sessionId));
    assertThat(enrollmentRepository.findById(response.getId())).isPresent();
  }

  @Test
  void enroll_rolledBack_savesNoNotification() {
    Long sessionId = saveSession(2);

    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status -> {
              enrollmentCommandService.enroll(sessionId, EMP_A);
              status.setRollbackOnly();
            });

    // 롤백 쪽은 이벤트가 넘어가지 않는다. 커밋되는 다른 사원의 알림이 보인 뒤에도 0건인지 확인한다.
    assertThat(enrollmentRepository.findBySessionIdAndEmployeeIdIn(sessionId, Arrays.asList(EMP_A)))
        .isEmpty();
    enrollmentCommandService.enroll(sessionId, EMP_B);
    assertThat(awaitNotifications(EMP_B, 1)).hasSize(1);
    assertThat(notificationRepository.findByEmployeeId(EMP_A)).isEmpty();
    assertThat(enrollmentRepository.findBySessionIdAndEmployeeIdIn(sessionId, Arrays.asList(EMP_B)))
        .hasSize(1);
  }

  @Test
  void cancel_promotesWaiting_savesPromotedNotification() {
    Long sessionId = saveSession(2);
    EnrollmentResponse first = enrollmentCommandService.enroll(sessionId, EMP_A);
    enrollmentCommandService.enroll(sessionId, EMP_B);
    enrollmentCommandService.enroll(sessionId, EMP_C); // 대기 한도 = 정원의 50% = 1
    assertThat(awaitNotifications(EMP_A, 1)).hasSize(1);
    assertThat(awaitNotifications(EMP_B, 1)).hasSize(1);
    assertThat(notificationRepository.findByEmployeeId(EMP_C)).isEmpty();

    enrollmentCommandService.cancel(first.getId(), EMP_A);

    List<Notification> promoted = awaitNotifications(EMP_C, 1);
    assertThat(promoted).hasSize(1);
    assertThat(promoted.get(0).getType()).isEqualTo(NotificationType.WAITING_PROMOTED);
    assertThat(promoted.get(0).getMessage()).contains(String.valueOf(sessionId));
    assertThat(notificationRepository.findByEmployeeId(EMP_A)).hasSize(1);
    assertThat(notificationRepository.findByEmployeeId(EMP_B)).hasSize(1);
  }

  private Long saveSession(int capacity) {
    Course course = courseRepository.save(Course.create("알림 통합 과정", "개발", null));
    LocalDate startDate = LocalDate.now(ZoneId.of("Asia/Seoul")).plusDays(30);
    CourseSession session =
        courseSessionRepository.save(CourseSession.create(course, startDate, "본사", capacity));
    return session.getId();
  }
}
