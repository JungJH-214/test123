# 에러 코드 추가하기

## 어디에
도메인마다 enum 하나: `com.example.eduhub.<도메인>.exception.<도메인>ErrorCode implements ErrorCode`
(예: `CourseErrorCode`, `EnrollmentErrorCode`). 이미 있으면 상수만 추가한다.

## 이름 규칙
`도메인_의미` 대문자 스네이크. 응답의 `error.code`로 그대로 나가므로 한 번 정하면 바꾸지 않는다 (프론트가 분기에 쓴다).
- 좋음: `COURSE_NOT_FOUND`, `ENROLLMENT_ALREADY_EXISTS`, `ENROLLMENT_CANCEL_DEADLINE_PASSED`
- 나쁨: `NOT_FOUND`(도메인 없음), `ERR_001`(뜻 없음), `courseNotFound`(형식)

## HTTP 상태 선택
| 상황 | 상태 |
|---|---|
| 대상이 없음 | `NOT_FOUND` (404) |
| 지금 상태에서 할 수 없음 (중복 신청, 마감 지남, 정원 초과 아닌 상태 충돌) | `CONFLICT` (409) |
| 입력 값이 업무 규칙에 맞지 않음 (형식 검증은 `@Valid`가 처리) | `BAD_REQUEST` (400) |
| 권한 없음 (관리자 전용 등) | `FORBIDDEN` (403) |

## 형식
```java
public enum CourseErrorCode implements ErrorCode {
  COURSE_NOT_FOUND(HttpStatus.NOT_FOUND, "과정을 찾을 수 없습니다."),
  COURSE_CLOSED(HttpStatus.CONFLICT, "종료된 과정입니다.");

  private final HttpStatus status;
  private final String message;

  CourseErrorCode(HttpStatus status, String message) {
    this.status = status;
    this.message = message;
  }

  @Override public HttpStatus status() { return status; }
  @Override public String message() { return message; }
}
```

던질 때: `throw new BizException(CourseErrorCode.COURSE_NOT_FOUND);`
`new RuntimeException("...")`, 새 예외 클래스 만들기는 하지 않는다. 응답 변환은 corp-common의 `BizExceptionHandler`가 자동으로 한다.
