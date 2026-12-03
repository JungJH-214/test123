package com.example.corp.common.auth;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;

/**
 * 로그인 토큰에서 꺼낸 현재 사용자. 컨트롤러 메서드에 {@code CurrentUser user} 파라미터를 두면 자동으로 채워진다.
 *
 * <p>토큰 클레임: sub = 사번(숫자), role = 역할(예: EMPLOYEE, ADMIN), name = 이름(선택). 요청 본문의 userId는 믿지 않는다.
 * 클레임이 잘못되면 {@link InvalidBearerTokenException}(401)을 던진다.
 */
public final class CurrentUser {

  public static final String ADMIN_ROLE = "ADMIN";
  private static final String INVALID_MESSAGE = "토큰의 사용자 정보가 올바르지 않습니다.";

  private final Long employeeId;
  private final String name;
  private final String role;

  private CurrentUser(Long employeeId, String name, String role) {
    this.employeeId = employeeId;
    this.name = name;
    this.role = role;
  }

  public static CurrentUser from(Jwt jwt) {
    String subject = jwt.getSubject();
    String role = jwt.getClaimAsString("role");
    if (subject == null || role == null || role.isBlank()) {
      throw new InvalidBearerTokenException(INVALID_MESSAGE);
    }
    try {
      return new CurrentUser(Long.valueOf(subject), jwt.getClaimAsString("name"), role);
    } catch (NumberFormatException e) {
      throw new InvalidBearerTokenException(INVALID_MESSAGE);
    }
  }

  public Long getEmployeeId() {
    return employeeId;
  }

  /** 토큰에 name 클레임이 없으면 null. */
  public String getName() {
    return name;
  }

  public String getRole() {
    return role;
  }

  public boolean isAdmin() {
    return ADMIN_ROLE.equals(role);
  }
}
