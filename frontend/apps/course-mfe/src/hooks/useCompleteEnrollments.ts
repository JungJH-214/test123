import type { CompletionResponse } from '@eduhub/api-client';
import { useCallback, useState } from 'react';
import { rosterApi } from '../api/clients';
import { toErrorMessage } from '../api/errorMessage';

export interface UseCompleteEnrollmentsResult {
  submitting: boolean;
  /** 마지막 처리 결과(수료된 ID와 실패 사유). 실패한 요청이면 null. */
  result: CompletionResponse | null;
  /** 요청 자체가 실패했을 때의 서버 메시지(409 시작 전 등). */
  error: string | null;
  complete: (employeeIds: number[]) => Promise<boolean>;
  reset: () => void;
}

/** 선택한 사원 수료 처리 (FR-08, 관리자). 일부가 실패해도 서버는 나머지를 처리하고 사유를 돌려준다. */
export function useCompleteEnrollments(sessionId: number): UseCompleteEnrollmentsResult {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CompletionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const complete = useCallback(
    async (employeeIds: number[]) => {
      setSubmitting(true);
      setError(null);
      setResult(null);
      try {
        const { data } = await rosterApi.complete({ sessionId, completionRequest: { employeeIds } });
        setResult(data);
        return true;
      } catch (e) {
        setError(toErrorMessage(e));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [sessionId],
  );

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { submitting, result, error, complete, reset };
}
