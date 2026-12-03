package com.example.corp.common.error;

import org.springframework.http.HttpStatus;

/**
 * 업무 오류 코드. 각 도메인이 enum으로 구현한다 (예: {@code CourseErrorCode.COURSE_NOT_FOUND}).
 *
 * <p>이름 규칙: {@code 도메인_의미} (대문자 스네이크). enum이 구현하면 {@link #name()}은 자동으로 제공된다.
 */
public interface ErrorCode {

  /** 응답의 error.code 값. enum 상수 이름. */
  String name();

  /** 이 오류로 응답할 HTTP 상태. */
  HttpStatus status();

  /** 사용자에게 보여 줄 메시지. */
  String message();
}
