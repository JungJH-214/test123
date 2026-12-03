import type { ErrorBody } from './generated';

/** 생성 클라이언트가 돌려주는 ApiResponse 래퍼({ success, data, error })의 Axios 응답에서 data를 꺼낸다. */
export function unwrap<T>(response: { data: { data?: T | null } }): T {
  return response.data.data as T;
}

/** API 에러에서 서버 오류 본문(error.code, error.message)을 꺼낸다. 없으면 null. */
export function toErrorResponse(e: unknown): ErrorBody | null {
  const body = (e as { response?: { data?: { error?: ErrorBody | null } } } | null)?.response?.data;
  return body?.error ?? null;
}

/** API 에러에서 사용자에게 보여 줄 메시지를 꺼낸다. 서버 error.message가 있으면 그것을 쓴다. */
export function toErrorMessage(e: unknown): string {
  const error = toErrorResponse(e);
  if (error?.message) {
    return error.message;
  }
  return e instanceof Error ? e.message : String(e);
}

/** API 에러의 HTTP 상태. 응답이 없으면 undefined. */
export function toErrorStatus(e: unknown): number | undefined {
  return (e as { response?: { status?: number } } | null)?.response?.status;
}
