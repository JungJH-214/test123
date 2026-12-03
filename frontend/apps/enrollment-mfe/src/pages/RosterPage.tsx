import type { CompletionFailure, RosterEntry } from '@eduhub/api-client';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useCompleteEnrollments } from '../hooks/useCompleteEnrollments';
import { useRoster } from '../hooks/useRoster';

/** 수료 처리 실패 사유 (CompletionFailureReason). */
export const FAILURE_REASON_LABELS: Record<string, string> = {
  NOT_ENROLLED: '이 회차에 신청 내역이 없습니다',
  WAITING: '대기 중이라 수료 처리할 수 없습니다',
  ALREADY_COMPLETED: '이미 수료 처리되었습니다',
  CANCELLED: '취소된 신청입니다',
};

function displayName(entry: RosterEntry | undefined, employeeId: number | undefined): string {
  if (!entry) {
    return `사원 ID ${employeeId}`;
  }
  return `${entry.name ?? '(이름 없음)'} (${entry.employeeNo ?? `ID ${entry.employeeId}`})`;
}

/**
 * 회차 명단과 수료 처리 (FR-08, 관리자).
 * 확정자는 체크박스로 골라 수료 처리하고(수료자는 "수료"로 표시), 대기자는 대기 순번 순으로 보여 준다.
 * 처리 결과는 수료 인원과 처리하지 않은 사원·사유를 함께 보여 준다. 시작 전 회차(409)는 서버가 준 이유를 그대로 보여 준다.
 */
export function RosterPage() {
  const sessionId = Number(useParams().sessionId);
  const { data, loading, error, forbidden, notFound, reload } = useRoster(sessionId);
  const { submitting, result, error: completeError, complete, reset } = useCompleteEnrollments(sessionId);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  // 결과 메시지에서 이름을 보여 주려고, 처리 직전 명단을 남겨 둔다(다시 불러오면 상태가 바뀌므로).
  const [snapshot, setSnapshot] = useState<RosterEntry[]>([]);

  // 다시 불러온 명단에서 더 이상 고를 수 없는 사원(다른 곳에서 수료·취소됨)은 선택에서 뺀다.
  useEffect(() => {
    if (!data) {
      return;
    }
    const selectableIds = new Set(
      (data.confirmed ?? []).filter((e) => e.status === 'CONFIRMED').map((e) => e.employeeId),
    );
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => selectableIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [data]);

  if (forbidden) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="warning">관리자만 볼 수 있습니다.</Alert>
      </Box>
    );
  }
  if (notFound) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info">회차를 찾을 수 없습니다.</Alert>
      </Box>
    );
  }
  if (loading && !data) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (!data) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">명단을 불러오지 못했습니다. ({error})</Alert>
      </Box>
    );
  }

  const confirmed = data.confirmed ?? [];
  const waiting = [...(data.waiting ?? [])].sort((a, b) => (a.waitingNumber ?? 0) - (b.waitingNumber ?? 0));
  const selectable = confirmed.filter((e) => e.status === 'CONFIRMED' && e.employeeId != null);
  const allSelected = selectable.length > 0 && selectable.every((e) => selected.has(e.employeeId!));

  const toggle = (employeeId: number) => {
    reset();
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(employeeId)) {
        next.delete(employeeId);
      } else {
        next.add(employeeId);
      }
      return next;
    });
  };

  const toggleAll = () => {
    reset();
    setSelected(allSelected ? new Set() : new Set(selectable.map((e) => e.employeeId!)));
  };

  const handleComplete = async () => {
    const sent = [...selected];
    setSnapshot([...confirmed, ...waiting]);
    const ok = await complete(sent);
    if (ok) {
      // 보낸 사원만 선택에서 뺀다(처리 중에는 체크박스를 막지만, 혹시 더해진 선택은 남긴다).
      setSelected((prev) => new Set([...prev].filter((id) => !sent.includes(id))));
    }
    reload();
  };

  const entryOf = (employeeId: number | undefined) => snapshot.find((e) => e.employeeId === employeeId);

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" component="h1" gutterBottom>
        회차 명단
      </Typography>
      <Typography color="text.secondary" gutterBottom>
        {data.courseTitle} · 시작일 {data.startDate} · 정원 {data.capacity}
      </Typography>
      {error && (
        <Alert severity="warning" sx={{ my: 2 }}>
          최신 명단을 불러오지 못했습니다. ({error})
        </Alert>
      )}

      {result && (
        <Alert severity={(result.failed ?? []).length > 0 ? 'warning' : 'success'} sx={{ my: 2 }} role="status">
          <Typography>{(result.completed ?? []).length}명을 수료 처리했습니다.</Typography>
          {(result.failed ?? []).length > 0 && (
            <>
              <Typography sx={{ mt: 1 }}>처리하지 않은 사원:</Typography>
              <ul style={{ margin: 0 }}>
                {(result.failed ?? []).map((f: CompletionFailure) => (
                  <li key={f.employeeId}>
                    {displayName(entryOf(f.employeeId), f.employeeId)} —{' '}
                    {FAILURE_REASON_LABELS[f.reason ?? ''] ?? f.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Alert>
      )}
      {completeError && (
        <Alert severity="error" sx={{ my: 2 }} onClose={reset}>
          {completeError}
        </Alert>
      )}

      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 3, mb: 1 }}>
        <Typography variant="h6" component="h2">
          확정자 ({confirmed.length})
        </Typography>
        <Button variant="contained" disabled={selected.size === 0 || submitting} onClick={() => void handleComplete()}>
          선택한 {selected.size}명 수료 처리
        </Button>
      </Stack>
      <Paper>
        <TableContainer>
          <Table size="small" aria-label="확정자">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={allSelected}
                    indeterminate={selected.size > 0 && !allSelected}
                    disabled={selectable.length === 0 || submitting}
                    onChange={toggleAll}
                    slotProps={{ input: { 'aria-label': '확정자 전체 선택' } }}
                  />
                </TableCell>
                <TableCell>이름</TableCell>
                <TableCell>사번</TableCell>
                <TableCell>상태</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {confirmed.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    확정자가 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                confirmed.map((entry) => (
                  <TableRow key={entry.enrollmentId}>
                    <TableCell padding="checkbox">
                      {entry.status === 'CONFIRMED' && entry.employeeId != null && (
                        <Checkbox
                          checked={selected.has(entry.employeeId)}
                          disabled={submitting}
                          onChange={() => toggle(entry.employeeId!)}
                          slotProps={{
                            input: {
                              'aria-label': `${entry.name ?? entry.employeeNo ?? `사원 ID ${entry.employeeId}`} 선택`,
                            },
                          }}
                        />
                      )}
                    </TableCell>
                    <TableCell>{entry.name ?? '-'}</TableCell>
                    <TableCell>{entry.employeeNo ?? '-'}</TableCell>
                    <TableCell>
                      {entry.status === 'COMPLETED' ? (
                        <Chip size="small" color="success" label="수료" />
                      ) : (
                        <Chip size="small" color="primary" label="확정" />
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Typography variant="h6" component="h2" sx={{ mt: 3, mb: 1 }}>
        대기자 ({waiting.length})
      </Typography>
      <Paper>
        <TableContainer>
          <Table size="small" aria-label="대기자">
            <TableHead>
              <TableRow>
                <TableCell>순번</TableCell>
                <TableCell>이름</TableCell>
                <TableCell>사번</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {waiting.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} align="center">
                    대기자가 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                waiting.map((entry) => (
                  <TableRow key={entry.enrollmentId}>
                    <TableCell>{entry.waitingNumber}</TableCell>
                    <TableCell>{entry.name ?? '-'}</TableCell>
                    <TableCell>{entry.employeeNo ?? '-'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Box sx={{ mt: 3 }}>
        <Link component={RouterLink} to="/admin">
          ← 과정 관리
        </Link>
      </Box>
    </Box>
  );
}

export default RosterPage;
