# 컨트롤러 템플릿

`<Domain>`, `<path>` 등을 바꿔 쓴다. 계층은 Controller → Service → Repository (컨트롤러에서 Repository 금지).

```java
package com.example.eduhub.<domain>.controller;

import com.example.corp.common.api.ApiResponse;
import com.example.corp.common.auth.CurrentUser;
import com.example.eduhub.<domain>.dto.<Domain>Response;
import com.example.eduhub.<domain>.service.<Domain>Service;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "<Domain>", description = "<설명>")
@RestController
@RequestMapping("/api/v1/<path>")
@RequiredArgsConstructor
public class <Domain>Controller {

  private final <Domain>Service service;

  @Operation(summary = "<요약>")
  @GetMapping("/{id}")
  public ApiResponse<<Domain>Response> get(
      @PathVariable Long id, @Parameter(hidden = true) CurrentUser user) {
    // 업무 오류는 서비스에서 throw new BizException(<Domain>ErrorCode.XXX)
    return ApiResponse.ok(service.get(id, user.getEmployeeId()));
  }
}
```

- 로그인 사용자가 필요 없는 API는 `CurrentUser` 파라미터를 빼면 된다
- 본문 없는 성공은 `ApiResponse.ok()` (반환형 `ApiResponse<Void>`)
- 관리자 확인: `user.isAdmin()`
