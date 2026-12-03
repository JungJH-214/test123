package com.example.eduhub.auth.config;

import com.example.corp.common.api.ApiResponse;
import com.example.corp.common.error.ErrorCode;
import com.example.eduhub.common.error.CommonErrorCode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

/** 인증 실패(401)와 권한 부족(403)을 ApiResponse.fail JSON으로 쓴다 (NFR-03). */
@Component
@RequiredArgsConstructor
public class JsonSecurityErrorHandler implements AuthenticationEntryPoint, AccessDeniedHandler {

  private static final String JSON_UTF8 = "application/json;charset=UTF-8";

  private final ObjectMapper objectMapper;

  @Override
  public void commence(
      HttpServletRequest request,
      HttpServletResponse response,
      AuthenticationException authException)
      throws IOException {
    response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
    write(response, HttpServletResponse.SC_UNAUTHORIZED, CommonErrorCode.UNAUTHORIZED);
  }

  @Override
  public void handle(
      HttpServletRequest request,
      HttpServletResponse response,
      AccessDeniedException accessDeniedException)
      throws IOException {
    write(response, HttpServletResponse.SC_FORBIDDEN, CommonErrorCode.FORBIDDEN);
  }

  private void write(HttpServletResponse response, int status, ErrorCode code) throws IOException {
    response.setStatus(status);
    response.setContentType(JSON_UTF8);
    objectMapper.writeValue(response.getOutputStream(), ApiResponse.fail(code));
  }
}
