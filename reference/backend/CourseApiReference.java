// 골든 예제: 과정 조회 API를 사내 규칙(corp-common)대로 만든 모습. 빌드에 포함되지 않는 참조용 파일이다.
// 실제 코드: backend/src/main/java/com/example/eduhub/course/
//
// 볼 것
// 1. 컨트롤러는 ApiResponse.ok(...)로 감싸 반환한다 (ResponseEntity 직접 사용 금지)
// 2. 업무 오류는 도메인 ErrorCode enum + BizException. 응답 변환은 corp-common이 한다
// 3. 사용자는 CurrentUser 파라미터로만 얻는다 (요청 본문의 userId를 믿지 않는다)
// 4. springdoc의 @ApiResponse와 이름이 겹치므로 springdoc 쪽을 전체 이름으로 쓴다

// ---- course/exception/CourseErrorCode.java ----
package com.example.eduhub.course.exception;

import com.example.corp.common.error.ErrorCode;
import org.springframework.http.HttpStatus;

public enum CourseErrorCode implements ErrorCode {
  COURSE_NOT_FOUND(HttpStatus.NOT_FOUND, "과정을 찾을 수 없습니다.");

  private final HttpStatus status;
  private final String message;

  CourseErrorCode(HttpStatus status, String message) {
    this.status = status;
    this.message = message;
  }

  @Override
  public HttpStatus status() {
    return status;
  }

  @Override
  public String message() {
    return message;
  }
}

// ---- course/service/CourseQueryService.java (발췌) ----
//
//  @Transactional(readOnly = true)
//  public CourseDetailResponse getDetail(Long id) {
//    Course course =
//        courseRepository
//            .findById(id)
//            .orElseThrow(() -> new BizException(CourseErrorCode.COURSE_NOT_FOUND));
//    return CourseDetailResponse.from(course, seatCounter);
//  }

// ---- course/controller/CourseController.java (발췌) ----
//
//  import com.example.corp.common.api.ApiResponse;
//
//  @Operation(summary = "과정 상세 조회 (회차 목록, 남은 자리 포함)")
//  @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "과정이 없음")
//  @GetMapping("/{id}")
//  public ApiResponse<CourseDetailResponse> getCourse(@PathVariable Long id) {
//    return ApiResponse.ok(courseQueryService.getDetail(id));
//  }
//
//  // 로그인 사용자가 필요한 API (예: 내 신청 목록)
//  @GetMapping("/me")
//  public ApiResponse<List<MyEnrollmentResponse>> mine(@Parameter(hidden = true) CurrentUser user) {
//    return ApiResponse.ok(service.findMine(user.getEmployeeId()));
//  }
//
// 응답 예
//  200 {"success":true,"data":{"id":1,"title":"..."},"error":null}
//  404 {"success":false,"data":null,"error":{"code":"COURSE_NOT_FOUND","message":"과정을 찾을 수 없습니다."}}
