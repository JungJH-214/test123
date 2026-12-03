package com.example.eduhub.enrollment.event;

import com.example.eduhub.enrollment.domain.Enrollment;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.ToString;

/** 신청이 확정되었다(FR-09). 트랜잭션 안에서 발행되며, 받는 쪽은 커밋 뒤(`AFTER_COMMIT`)에 처리한다. 엔티티 대신 ID만 담는다. */
@Getter
@ToString
@AllArgsConstructor
public final class EnrollmentConfirmedEvent {

  private final Long enrollmentId;
  private final Long employeeId;
  private final Long sessionId;
  private final ConfirmReason reason;

  public static EnrollmentConfirmedEvent of(Enrollment enrollment, ConfirmReason reason) {
    return new EnrollmentConfirmedEvent(
        enrollment.getId(), enrollment.getEmployeeId(), enrollment.getSession().getId(), reason);
  }
}
