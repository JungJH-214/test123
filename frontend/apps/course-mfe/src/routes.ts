/** 화면 경로. 여러 화면이 링크로 쓰므로 페이지 모듈끼리 서로 import하지 않게 여기에 모은다. */

export const COURSE_NEW_PATH = '/admin/courses/new';
export const courseEditPath = (courseId: number) => `/admin/courses/${courseId}/edit`;
export const rosterPath = (sessionId: number) => `/admin/sessions/${sessionId}/roster`;

/** 경로의 ID가 양의 정수인지. 아니면 요청을 보내지 않고 "찾을 수 없음"으로 처리한다. */
export function isValidId(id: number): boolean {
  return Number.isInteger(id) && id > 0;
}
