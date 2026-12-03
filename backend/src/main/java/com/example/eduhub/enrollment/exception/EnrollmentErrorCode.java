package com.example.eduhub.enrollment.exception;

import com.example.corp.common.error.ErrorCode;
import org.springframework.http.HttpStatus;

public enum EnrollmentErrorCode implements ErrorCode {
  ENROLLMENT_DUPLICATE(HttpStatus.CONFLICT, "이미 신청한 회차입니다."),
  ENROLLMENT_NOT_FOUND(HttpStatus.NOT_FOUND, "신청을 찾을 수 없습니다."),
  ENROLLMENT_ALREADY_CANCELLED(HttpStatus.CONFLICT, "이미 취소한 신청입니다."),
  ENROLLMENT_NOT_CANCELLABLE(HttpStatus.CONFLICT, "취소할 수 없는 상태입니다."),
  CANCEL_DEADLINE_PASSED(HttpStatus.CONFLICT, "취소 마감이 지났습니다. 회차 시작 1일 전까지 취소할 수 있습니다."),
  SESSION_FULL(HttpStatus.CONFLICT, "정원과 대기 인원이 모두 찼습니다."),
  SESSION_NOT_STARTED(HttpStatus.CONFLICT, "시작 전인 회차는 수료 처리할 수 없습니다.");

  private final HttpStatus status;
  private final String message;

  EnrollmentErrorCode(HttpStatus status, String message) {
    this.status = status;
    this.message = message;
  }

  @Override
  public HttpStatus status() {
    return status;
  }

  @Override
  public String message() {
    return message;
  }
}
