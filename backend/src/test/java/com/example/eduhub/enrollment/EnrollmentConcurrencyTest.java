package com.example.eduhub.enrollment;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.corp.common.error.BizException;
import com.example.eduhub.course.domain.Course;
import com.example.eduhub.course.domain.CourseSession;
import com.example.eduhub.course.repository.CourseRepository;
import com.example.eduhub.course.repository.CourseSessionRepository;
import com.example.eduhub.enrollment.domain.Enrollment;
import com.example.eduhub.enrollment.domain.EnrollmentStatus;
import com.example.eduhub.enrollment.dto.EnrollmentResponse;
import com.example.eduhub.enrollment.exception.EnrollmentErrorCode;
import com.example.eduhub.enrollment.repository.EnrollmentRepository;
import com.example.eduhub.enrollment.service.EnrollmentCommandService;
import com.example.eduhub.notification.NotificationTestSupport;
import com.example.eduhub.notification.config.NotificationAsyncConfig;
import com.example.eduhub.notification.domain.Notification;
import com.example.eduhub.notification.domain.NotificationType;
import com.example.eduhub.notification.repository.NotificationRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import javax.persistence.EntityManager;
import javax.persistence.PersistenceContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.test.context.ActiveProfiles;

/**
 * NFR-01 확인용. 로컬 PostgreSQL(pgtest)이 필요하다. CourseSessionRepository.findByIdForUpdate의 @Lock을 주석
 * 처리하면 실패해야 한다.
 */
@SpringBootTest
@ActiveProfiles("pgtest")
class EnrollmentConcurrencyTest {

  private static final int THREADS = 32;
  private static final int APPLICANTS = 100;
  private static final int CAPACITY = 10;

  @Autowired private EnrollmentCommandService enrollmentCommandService;
  @Autowired private EnrollmentRepository enrollmentRepository;
  @Autowired private CourseRepository courseRepository;
  @Autowired private CourseSessionRepository courseSessionRepository;
  @Autowired private NotificationRepository notificationRepository;

  @Autowired
  @Qualifier(NotificationAsyncConfig.EXECUTOR)
  private ThreadPoolTaskExecutor notificationExecutor;

  @PersistenceContext private EntityManager entityManager;

  @BeforeEach
  void clearBefore() {
    clearNotifications();
  }

  @AfterEach
  void cleanUp() {
    clearNotifications();
    enrollmentRepository.deleteAllInBatch();
    courseSessionRepository.deleteAllInBatch();
    courseRepository.deleteAllInBatch();
  }

  @Test
  void hundredApplicants_capacityTen_confirmedTenWaitingFive() throws Exception {
    CourseSession session = saveSession();

    Result result = runConcurrently(session.getId(), 1L);

    assertThat(
            enrollmentRepository.countBySessionIdAndStatus(
                session.getId(), EnrollmentStatus.CONFIRMED))
        .isEqualTo(10);
    assertThat(
            enrollmentRepository.countBySessionIdAndStatus(
                session.getId(), EnrollmentStatus.WAITING))
        .isEqualTo(5);
    assertThat(totalInSession(session.getId())).isEqualTo(15);
    assertThat(result.succeeded).isEqualTo(15);
    assertThat(result.rejected).isEqualTo(85);
    assertThat(result.otherErrors).isEmpty();
    assertWaitingNumbers(result);
    assertThat(
            result.responses.stream()
                .filter(r -> r.getStatus() == EnrollmentStatus.CONFIRMED)
                .map(EnrollmentResponse::getWaitingNumber)
                .collect(Collectors.toList()))
        .hasSize(10)
        .containsOnlyNulls();
    assertWaitingNumbersFollowIdOrder(session.getId(), result);
    assertNotifications(1L, 1100L, confirmedResponses(result), 0L);
  }

  @Test
  void nineConfirmed_hundredApplicants_lastSeatOnlyOnce() throws Exception {
    CourseSession session = saveSession();
    for (long employeeId = 1001L; employeeId <= 1009L; employeeId++) {
      enrollmentRepository.save(Enrollment.create(session, employeeId, EnrollmentStatus.CONFIRMED));
    }

    Result result = runConcurrently(session.getId(), 1L);

    assertThat(
            enrollmentRepository.countBySessionIdAndStatus(
                session.getId(), EnrollmentStatus.CONFIRMED))
        .isEqualTo(10);
    assertThat(
            enrollmentRepository.countBySessionIdAndStatus(
                session.getId(), EnrollmentStatus.WAITING))
        .isEqualTo(5);
    assertThat(totalInSession(session.getId())).isEqualTo(15);
    assertThat(result.succeeded).isEqualTo(6);
    assertThat(result.rejected).isEqualTo(94);
    assertThat(result.otherErrors).isEmpty();
    assertWaitingNumbers(result);
    // 사원 1001~1009는 저장소로 직접 넣어 알림이 없다. 알림은 이번 신청의 확정 응답 몫뿐이다.
    assertNotifications(1L, 1100L, confirmedResponses(result), 0L);
  }

  private long confirmedResponses(Result result) {
    return result.responses.stream()
        .filter(r -> r.getStatus() == EnrollmentStatus.CONFIRMED)
        .count();
  }

  private void clearNotifications() {
    NotificationTestSupport.awaitIdle(notificationExecutor);
    notificationRepository.deleteAllInBatch();
  }

  /** 알림 풀이 빌 때까지 기다린 뒤, 사원 범위의 알림 건수와 사원·유형별 중복 없음을 확인한다. */
  private void assertNotifications(
      long fromEmployeeId, long toEmployeeId, long expectedConfirmed, long expectedPromoted) {
    NotificationTestSupport.awaitIdle(notificationExecutor);
    List<Notification> notifications =
        notificationRepository.findAll().stream()
            .filter(n -> n.getEmployeeId() >= fromEmployeeId && n.getEmployeeId() <= toEmployeeId)
            .collect(Collectors.toList());
    assertThat(
            notifications.stream()
                .filter(n -> n.getType() == NotificationType.ENROLLMENT_CONFIRMED)
                .count())
        .as("ENROLLMENT_CONFIRMED 알림 수")
        .isEqualTo(expectedConfirmed);
    assertThat(
            notifications.stream()
                .filter(n -> n.getType() == NotificationType.WAITING_PROMOTED)
                .count())
        .as("WAITING_PROMOTED 알림 수")
        .isEqualTo(expectedPromoted);
    assertThat(
            notifications.stream()
                .collect(Collectors.groupingBy(n -> n.getEmployeeId() + ":" + n.getType()))
                .values())
        .as("사원·유형별 중복 없음")
        .allMatch(group -> group.size() == 1);
  }

  private void assertWaitingNumbers(Result result) {
    List<Integer> numbers =
        result.responses.stream()
            .filter(r -> r.getStatus() == EnrollmentStatus.WAITING)
            .map(EnrollmentResponse::getWaitingNumber)
            .collect(Collectors.toList());
    assertThat(numbers).hasSize(5).containsExactlyInAnyOrder(1, 2, 3, 4, 5);
  }

  /** R3: 응답 순번 순서가 D-04 순서(같은 회차 WAITING 중 id 오름차순)와 같다. id는 회차 락을 잡은 뒤 발급되므로 실제 신청 순서다. */
  private void assertWaitingNumbersFollowIdOrder(Long sessionId, Result result) {
    List<Long> dbOrder =
        entityManager
            .createQuery(
                "select e from Enrollment e where e.session.id = :sid and e.status = :st"
                    + " order by e.id",
                Enrollment.class)
            .setParameter("sid", sessionId)
            .setParameter("st", EnrollmentStatus.WAITING)
            .getResultList()
            .stream()
            .map(Enrollment::getId)
            .collect(Collectors.toList());
    List<Long> responseOrder =
        result.responses.stream()
            .filter(r -> r.getStatus() == EnrollmentStatus.WAITING)
            .sorted(Comparator.comparing(EnrollmentResponse::getWaitingNumber))
            .map(EnrollmentResponse::getId)
            .collect(Collectors.toList());
    assertThat(responseOrder).containsExactlyElementsOf(dbOrder);
  }

  private long totalInSession(Long sessionId) {
    return enrollmentRepository.countBySessionIdAndStatus(sessionId, EnrollmentStatus.CONFIRMED)
        + enrollmentRepository.countBySessionIdAndStatus(sessionId, EnrollmentStatus.WAITING);
  }

  private CourseSession saveSession() {
    Course course = courseRepository.save(Course.create("동시성 과정", "개발", null));
    return courseSessionRepository.save(
        CourseSession.create(course, LocalDate.of(2026, 12, 1), "본사", CAPACITY));
  }

  private Result runConcurrently(Long sessionId, long firstEmployeeId) throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(THREADS);
    CountDownLatch ready = new CountDownLatch(APPLICANTS);
    CountDownLatch start = new CountDownLatch(1);
    CountDownLatch done = new CountDownLatch(APPLICANTS);
    AtomicInteger succeeded = new AtomicInteger();
    AtomicInteger rejected = new AtomicInteger();
    Queue<Throwable> otherErrors = new ConcurrentLinkedQueue<>();
    Queue<EnrollmentResponse> responses = new ConcurrentLinkedQueue<>();

    boolean finished;
    try {
      for (int i = 0; i < APPLICANTS; i++) {
        long employeeId = firstEmployeeId + i;
        pool.submit(
            () -> {
              try {
                ready.countDown();
                start.await();
                responses.add(enrollmentCommandService.enroll(sessionId, employeeId));
                succeeded.incrementAndGet();
              } catch (BizException e) {
                if (e.code() == EnrollmentErrorCode.SESSION_FULL) {
                  rejected.incrementAndGet();
                } else {
                  otherErrors.add(e);
                }
              } catch (Throwable e) {
                otherErrors.add(e);
              } finally {
                done.countDown();
              }
            });
      }
      // 스레드가 32개뿐이라 ready.await()는 쓰지 않는다 (작업 100개가 동시에 대기하지 못한다).
      start.countDown();
      finished = done.await(60, TimeUnit.SECONDS);
    } finally {
      pool.shutdownNow();
      pool.awaitTermination(10, TimeUnit.SECONDS);
    }

    assertThat(finished).as("60초 안에 모든 신청이 끝나야 한다").isTrue();
    return new Result(
        succeeded.get(), rejected.get(), new ArrayList<>(otherErrors), new ArrayList<>(responses));
  }

  private static class Result {
    private final int succeeded;
    private final int rejected;
    private final List<Throwable> otherErrors;
    private final List<EnrollmentResponse> responses;

    private Result(
        int succeeded,
        int rejected,
        List<Throwable> otherErrors,
        List<EnrollmentResponse> responses) {
      this.succeeded = succeeded;
      this.rejected = rejected;
      this.otherErrors = otherErrors;
      this.responses = responses;
    }
  }
}
