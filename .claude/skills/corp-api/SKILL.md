---
name: corp-api
description: EduHub 백엔드에서 Controller, Service, 예외, 에러 코드를 새로 만들거나 수정할 때 사용한다. 사내 공통 모듈 corp-common의 ApiResponse, BizException, ErrorCode, CurrentUser 사용법과 템플릿을 제공한다.
---

# corp-api 사용 가이드

공통 모듈 소스는 `libs/corp-common/src/main/java/com/example/corp/common/`. 여기에 없는 클래스·메서드는 쓰지 않는다.

- 새 API 컨트롤러 → `templates/Controller.java.md`를 복사해서 시작
- 업무 오류·에러 코드 추가 → `guides/error-codes.md`
- 모범 구현 → `reference/backend/CourseApiReference.java`
- 다 만들면 `./gradlew test --tests "*CorpRulesTest"`로 규칙 위반이 없는지 확인

주의: springdoc의 `@io.swagger.v3.oas.annotations.responses.ApiResponse`와 이름이 같다. 컨트롤러에서는 corp-common의 `ApiResponse`를 import하고, springdoc 애너테이션은 전체 이름으로 쓴다.
