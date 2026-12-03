// API 인스턴스는 @eduhub/api-client가 만든다(모든 앱이 singleton으로 공유). 여기서는 기존 훅·테스트의 import 경로를 유지하려고 다시 내보내기만 한다.
export { courseAdminApi, courseApi } from '@eduhub/api-client';
