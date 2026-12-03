package com.example.corp.common.error;

import java.util.Objects;

/** 업무 오류. {@code throw new BizException(CourseErrorCode.COURSE_NOT_FOUND)}처럼 쓴다. */
public class BizException extends RuntimeException {

  private final ErrorCode code;

  public BizException(ErrorCode code) {
    super(Objects.requireNonNull(code, "code").message());
    this.code = code;
  }

  public ErrorCode code() {
    return code;
  }
}
