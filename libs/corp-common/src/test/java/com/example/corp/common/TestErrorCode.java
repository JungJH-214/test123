package com.example.corp.common;

import com.example.corp.common.error.ErrorCode;
import org.springframework.http.HttpStatus;

public enum TestErrorCode implements ErrorCode {
  SAMPLE_NOT_FOUND(HttpStatus.NOT_FOUND, "샘플을 찾을 수 없습니다.");

  private final HttpStatus status;
  private final String message;

  TestErrorCode(HttpStatus status, String message) {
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
