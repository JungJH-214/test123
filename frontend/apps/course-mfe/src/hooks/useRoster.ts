import type { RosterResponse } from '@eduhub/api-client';
import { useCallback, useEffect, useState } from 'react';
import { rosterApi } from '../api/clients';
import { toErrorMessage } from '../api/errorMessage';

export interface UseRosterResult {
  data: RosterResponse | null;
  loading: boolean;
  /** 403·404 이외의 실패 메시지. */
  error: string | null;
  /** 관리자가 아님(403). */
  forbidden: boolean;
  /** 회차가 없거나(404) id가 올바르지 않음. */
  notFound: boolean;
  /** 수료 처리 뒤 다시 불러온다. 보여 주던 명단은 그대로 두고 바꾼다. */
  reload: () => void;
}

type State = Omit<UseRosterResult, 'reload'>;

const EMPTY: State = { data: null, loading: false, error: null, forbidden: false, notFound: false };

function statusOf(e: unknown): number | undefined {
  return (e as { response?: { status?: number } } | null)?.response?.status;
}

/** 회차 명단 (FR-08, 관리자). */
export function useRoster(sessionId: number): UseRosterResult {
  const [state, setState] = useState<State>({ ...EMPTY, loading: true });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      setState({ ...EMPTY, notFound: true });
      return;
    }
    let cancelled = false;
    setState((prev) =>
      prev.data?.sessionId === sessionId ? { ...prev, error: null } : { ...EMPTY, loading: true },
    );

    rosterApi
      .getRoster({ sessionId })
      .then((response) => {
        if (!cancelled) {
          setState({ ...EMPTY, data: response.data });
        }
      })
      .catch((e: unknown) => {
        if (cancelled) {
          return;
        }
        const status = statusOf(e);
        if (status === 403) {
          setState({ ...EMPTY, forbidden: true });
        } else if (status === 404) {
          setState({ ...EMPTY, notFound: true });
        } else {
          const error = toErrorMessage(e);
          setState((prev) => ({ ...EMPTY, data: prev.data?.sessionId === sessionId ? prev.data : null, error }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, version]);

  return { ...state, reload };
}
