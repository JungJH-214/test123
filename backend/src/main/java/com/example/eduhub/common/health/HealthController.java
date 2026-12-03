package com.example.eduhub.common.health;

import com.example.corp.common.api.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@SecurityRequirements()
@Tag(name = "Health", description = "서버 상태 확인")
@RestController
@RequestMapping("/api/health")
public class HealthController {

  @Operation(summary = "서버 상태 확인", description = "서버가 요청을 받을 수 있으면 UP을 반환한다.")
  @GetMapping
  public ApiResponse<HealthResponse> health() {
    return ApiResponse.ok(HealthResponse.up());
  }
}
