package com.example.corp.common.error;

import com.example.corp.common.api.ApiResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** BizException을 ErrorCode의 HTTP 상태와 {@code ApiResponse.fail(code)}로 바꾼다. 자동 구성으로 등록된다. */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class BizExceptionHandler {

  @ExceptionHandler(BizException.class)
  public ResponseEntity<ApiResponse<Void>> handle(BizException e) {
    return ResponseEntity.status(e.code().status()).body(ApiResponse.fail(e.code()));
  }
}
