import type { ErrorResponse } from './generated';

/** API 에러에서 서버 ErrorResponse를 꺼낸다. 없으면 null. */
export function toErrorResponse(e: unknown): ErrorResponse | null {
  return (e as { response?: { data?: ErrorResponse } } | null)?.response?.data ?? null;
}

/** API 에러에서 사용자에게 보여 줄 메시지를 꺼낸다. 서버 ErrorResponse.message가 있으면 그것을 쓴다. */
export function toErrorMessage(e: unknown): string {
  const data = toErrorResponse(e);
  if (data?.message) {
    return data.message;
  }
  return e instanceof Error ? e.message : String(e);
}

/** API 에러의 HTTP 상태. 응답이 없으면 undefined. */
export function toErrorStatus(e: unknown): number | undefined {
  return (e as { response?: { status?: number } } | null)?.response?.status;
}
