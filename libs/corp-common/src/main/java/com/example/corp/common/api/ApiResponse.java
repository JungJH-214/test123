package com.example.corp.common.api;

import com.example.corp.common.error.ErrorCode;

/**
 * 사내 공통 응답. 모든 API는 {@code ApiResponse.ok(data)}로 감싸 반환한다.
 *
 * <pre>
 * 성공: {"success": true,  "data": {...}, "error": null}
 * 실패: {"success": false, "data": null,  "error": {"code": "COURSE_NOT_FOUND", "message": "..."}}
 * </pre>
 */
public final class ApiResponse<T> {

  private final boolean success;
  private final T data;
  private final ErrorBody error;

  private ApiResponse(boolean success, T data, ErrorBody error) {
    this.success = success;
    this.data = data;
    this.error = error;
  }

  public static <T> ApiResponse<T> ok(T data) {
    return new ApiResponse<>(true, data, null);
  }

  /** 본문 없는 성공 (생성·삭제 등). */
  public static ApiResponse<Void> ok() {
    return new ApiResponse<>(true, null, null);
  }

  public static ApiResponse<Void> fail(ErrorCode code) {
    return new ApiResponse<>(false, null, new ErrorBody(code.name(), code.message()));
  }

  public boolean isSuccess() {
    return success;
  }

  public T getData() {
    return data;
  }

  public ErrorBody getError() {
    return error;
  }
}
