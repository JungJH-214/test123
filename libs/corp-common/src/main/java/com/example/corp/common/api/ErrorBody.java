package com.example.corp.common.api;

/** 실패 응답의 error 부분. code는 {@code ErrorCode.name()}, message는 {@code ErrorCode.message()}. */
public final class ErrorBody {

  private final String code;
  private final String message;

  public ErrorBody(String code, String message) {
    this.code = code;
    this.message = message;
  }

  public String getCode() {
    return code;
  }

  public String getMessage() {
    return message;
  }
}
