package com.example.eduhub.common.error;

import com.example.corp.common.api.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** BizException은 corp-common의 BizExceptionHandler가 처리한다. 여기서는 그 밖의 요청 오류만 처리한다. */
@RestControllerAdvice
public class GlobalExceptionHandler {

  /** {@code @Valid} 검증 실패. */
  @ExceptionHandler(MethodArgumentNotValidException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleValidation(MethodArgumentNotValidException e) {
    return ApiResponse.fail(CommonErrorCode.VALIDATION_FAILED);
  }

  /** 본문이 없거나 JSON, 날짜 형식이 잘못된 경우. */
  @ExceptionHandler(HttpMessageNotReadableException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleNotReadable(HttpMessageNotReadableException e) {
    return ApiResponse.fail(CommonErrorCode.INVALID_REQUEST);
  }
}
