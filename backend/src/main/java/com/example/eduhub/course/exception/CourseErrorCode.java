package com.example.eduhub.course.exception;

import com.example.corp.common.error.ErrorCode;
import org.springframework.http.HttpStatus;

public enum CourseErrorCode implements ErrorCode {
  COURSE_NOT_FOUND(HttpStatus.NOT_FOUND, "과정을 찾을 수 없습니다."),
  COURSE_CLOSED(HttpStatus.CONFLICT, "종료된 과정입니다."),
  SESSION_NOT_FOUND(HttpStatus.NOT_FOUND, "회차를 찾을 수 없습니다."),
  SESSION_CLOSED(HttpStatus.CONFLICT, "종료된 회차입니다.");

  private final HttpStatus status;
  private final String message;

  CourseErrorCode(HttpStatus status, String message) {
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
