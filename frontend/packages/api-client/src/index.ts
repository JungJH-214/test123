// 백엔드 OpenAPI 스펙에서 생성한 클라이언트. 직접 수정하지 말고 `npm run generate:api`로 다시 생성한다.
export * from './generated';
// 토큰 저장소와 토큰을 붙이는 Axios 인스턴스(http), 401 처리 (NFR-03)
export * from './auth';
export * from './errorMessage';

import { http } from './auth';
import {
  AuthApi,
  Configuration,
  CourseAdminApi,
  CourseApi,
  EnrollmentApi,
  RosterApi,
} from './generated';

/**
 * 생성 API 클라이언트 인스턴스. 모든 앱(shell, MFE)이 이 패키지를 singleton으로 공유하므로
 * 인스턴스와 토큰 처리는 여기서만 만든다. basePath ''는 같은 출처의 /api로 요청한다(개발 중에는 Vite 프록시).
 */
export const apiConfiguration = new Configuration({ basePath: '' });

/** 로그인과 현재 사용자 확인 (NFR-03). */
export const authApi = new AuthApi(apiConfiguration, undefined, http);
/** 과정 목록·상세 (FR-01, FR-02). */
export const courseApi = new CourseApi(apiConfiguration, undefined, http);
/** 관리자용 과정·회차 등록, 수정, 종료 (FR-03). */
export const courseAdminApi = new CourseAdminApi(apiConfiguration, undefined, http);
/** 수강 신청(FR-04·05), 내 신청 내역(FR-07), 신청 취소(FR-06). */
export const enrollmentApi = new EnrollmentApi(apiConfiguration, undefined, http);
/** 회차 명단 조회와 수료 처리 (FR-08, 관리자). */
export const rosterApi = new RosterApi(apiConfiguration, undefined, http);
