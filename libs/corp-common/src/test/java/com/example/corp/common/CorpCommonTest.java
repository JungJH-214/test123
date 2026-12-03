package com.example.corp.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.corp.common.api.ApiResponse;
import com.example.corp.common.auth.CurrentUser;
import com.example.corp.common.error.BizException;
import com.example.corp.common.error.BizExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;

class CorpCommonTest {

  private static Jwt jwt(String sub, String role) {
    Jwt.Builder b = Jwt.withTokenValue("t").header("alg", "HS256").claim("name", "홍길동");
    if (sub != null) {
      b.subject(sub);
    }
    if (role != null) {
      b.claim("role", role);
    }
    return b.build();
  }

  @Test
  void ok는_데이터를_감싸고_error가_없다() {
    ApiResponse<String> r = ApiResponse.ok("hello");
    assertThat(r.isSuccess()).isTrue();
    assertThat(r.getData()).isEqualTo("hello");
    assertThat(r.getError()).isNull();
  }

  @Test
  void fail은_에러코드_이름과_메시지를_담는다() {
    ApiResponse<Void> r = ApiResponse.fail(TestErrorCode.SAMPLE_NOT_FOUND);
    assertThat(r.isSuccess()).isFalse();
    assertThat(r.getError().getCode()).isEqualTo("SAMPLE_NOT_FOUND");
    assertThat(r.getError().getMessage()).isEqualTo("샘플을 찾을 수 없습니다.");
  }

  @Test
  void BizException은_에러코드의_상태와_fail_응답이_된다() {
    ResponseEntity<ApiResponse<Void>> res =
        new BizExceptionHandler().handle(new BizException(TestErrorCode.SAMPLE_NOT_FOUND));
    assertThat(res.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    assertThat(res.getBody().getError().getCode()).isEqualTo("SAMPLE_NOT_FOUND");
  }

  @Test
  void 토큰에서_사번_이름_역할을_꺼내고_ADMIN이면_isAdmin() {
    CurrentUser u = CurrentUser.from(jwt("1001", "ADMIN"));
    assertThat(u.getEmployeeId()).isEqualTo(1001L);
    assertThat(u.getName()).isEqualTo("홍길동");
    assertThat(u.isAdmin()).isTrue();
    assertThat(CurrentUser.from(jwt("1002", "EMPLOYEE")).isAdmin()).isFalse();
  }

  @Test
  void sub가_숫자가_아니거나_role이_없으면_401예외() {
    assertThatThrownBy(() -> CurrentUser.from(jwt("abc", "ADMIN")))
        .isInstanceOf(InvalidBearerTokenException.class);
    assertThatThrownBy(() -> CurrentUser.from(jwt("1001", null)))
        .isInstanceOf(InvalidBearerTokenException.class);
  }
}
