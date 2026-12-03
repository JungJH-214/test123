package com.example.eduhub.enrollment.controller;

import com.example.corp.common.api.ApiResponse;
import com.example.corp.common.auth.CurrentUser;
import com.example.eduhub.enrollment.domain.EnrollmentStatus;
import com.example.eduhub.enrollment.dto.EnrollmentResponse;
import com.example.eduhub.enrollment.dto.MyEnrollmentResponse;
import com.example.eduhub.enrollment.service.EnrollmentCommandService;
import com.example.eduhub.enrollment.service.MyEnrollmentQueryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * 회차 수강 신청 (FR-04, NFR-01).
 *
 * <p>신청자는 토큰의 사원(NFR-03)이다. 요청의 헤더나 본문 값은 신청자로 쓰지 않는다.
 */
@Tag(name = "Enrollment", description = "수강 신청·내 신청 내역")
@RestController
@RequiredArgsConstructor
public class EnrollmentController {

  private final EnrollmentCommandService enrollmentCommandService;
  private final MyEnrollmentQueryService myEnrollmentQueryService;

  @Operation(summary = "수강 신청 (정원 안이면 확정, 정원이 차면 대기)")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "201",
      description = "신청 성공 (status: CONFIRMED, 또는 WAITING과 waitingNumber)")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "400",
      description = "경로 값 형식 오류 (INVALID_REQUEST)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "401",
      description = "토큰이 없거나 올바르지 않음 (UNAUTHORIZED)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "404",
      description = "회차가 없음 (SESSION_NOT_FOUND)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "409",
      description = "종료된 회차, 중복 신청, 정원·대기 마감 (SESSION_CLOSED, ENROLLMENT_DUPLICATE, SESSION_FULL)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @PostMapping("/api/v1/sessions/{sessionId}/enrollments")
  @ResponseStatus(HttpStatus.CREATED)
  public ApiResponse<EnrollmentResponse> enroll(
      @PathVariable Long sessionId, @Parameter(hidden = true) CurrentUser user) {
    return ApiResponse.ok(enrollmentCommandService.enroll(sessionId, user.getEmployeeId()));
  }

  @Operation(summary = "내 신청 내역 조회 (최근 신청순, 대기 순번 포함)")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "조회 성공")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "400",
      description = "상태 값 형식 오류 (INVALID_REQUEST)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "401",
      description = "토큰이 없거나 올바르지 않음 (UNAUTHORIZED)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @GetMapping("/api/me/enrollments")
  public ApiResponse<List<MyEnrollmentResponse>> myEnrollments(
      @Parameter(hidden = true) CurrentUser user,
      @Parameter(description = "신청 상태. 생략하면 전체") @RequestParam(required = false)
          EnrollmentStatus status) {
    return ApiResponse.ok(myEnrollmentQueryService.findMine(user.getEmployeeId(), status));
  }

  @Operation(summary = "내 신청 취소 (확정 취소 시 대기 1순위 자동 확정)")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "200",
      description = "취소 성공 (status: CANCELLED)")
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "400",
      description = "경로 값 형식 오류 (INVALID_REQUEST)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "401",
      description = "토큰이 없거나 올바르지 않음 (UNAUTHORIZED)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "404",
      description = "내 신청이 없음 (ENROLLMENT_NOT_FOUND)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @io.swagger.v3.oas.annotations.responses.ApiResponse(
      responseCode = "409",
      description =
          "이미 취소됨, 취소할 수 없는 상태, 취소 마감, 종료된 회차 (ENROLLMENT_ALREADY_CANCELLED,"
              + " ENROLLMENT_NOT_CANCELLABLE, CANCEL_DEADLINE_PASSED, SESSION_CLOSED)",
      content = @Content(schema = @Schema(implementation = ApiResponse.class)))
  @PostMapping("/api/me/enrollments/{enrollmentId}/cancel")
  public ApiResponse<EnrollmentResponse> cancel(
      @PathVariable Long enrollmentId, @Parameter(hidden = true) CurrentUser user) {
    return ApiResponse.ok(enrollmentCommandService.cancel(enrollmentId, user.getEmployeeId()));
  }
}
