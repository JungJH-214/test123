import { rosterApi, type RosterResponse } from '@eduhub/api-client';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RosterPage } from './RosterPage';

vi.mock('@eduhub/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@eduhub/api-client')>()),
  rosterApi: { getRoster: vi.fn(), complete: vi.fn() },
}));

const getRoster = vi.mocked(rosterApi.getRoster);
const complete = vi.mocked(rosterApi.complete);

const ROSTER: RosterResponse = {
  sessionId: 30,
  courseTitle: 'Java 기초',
  startDate: '2026-11-30',
  capacity: 3,
  confirmed: [
    { enrollmentId: 1, employeeId: 11, employeeNo: 'E0011', name: '김확정', status: 'CONFIRMED' },
    { enrollmentId: 2, employeeId: 12, employeeNo: 'E0012', name: '이확정', status: 'CONFIRMED' },
    { enrollmentId: 3, employeeId: 13, employeeNo: 'E0013', name: '박수료', status: 'COMPLETED' },
  ],
  // 서버 순서와 상관없이 대기 순번 순으로 보여 주는지 보려고 뒤섞어 둔다.
  waiting: [
    { enrollmentId: 5, employeeId: 22, employeeNo: 'E0022', name: '대기둘', status: 'WAITING', waitingNumber: 2 },
    { enrollmentId: 4, employeeId: 21, employeeNo: 'E0021', name: '대기하나', status: 'WAITING', waitingNumber: 1 },
  ],
};

type Resolved<T extends (...args: never[]) => unknown> = Awaited<ReturnType<T>>;

function ok<T>(data: T) {
  return { data } as Resolved<typeof rosterApi.getRoster> & { data: T };
}

function apiError(status: number, code: string, message: string) {
  return Object.assign(new Error(`status ${status}`), { response: { status, data: { code, message } } });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/sessions/30/roster']}>
      <Routes>
        <Route path="/admin/sessions/:sessionId/roster" element={<RosterPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function rowOf(tableName: string, name: string) {
  return within(screen.getByRole('table', { name: tableName })).getByRole('row', { name: new RegExp(name) });
}

describe('RosterPage', () => {
  beforeEach(() => {
    getRoster.mockReset();
    complete.mockReset();
  });

  it('과정명·시작일과 확정자(수료자는 수료 표시), 대기 순번 순 대기자를 보여 준다', async () => {
    getRoster.mockResolvedValue(ok(ROSTER));
    renderPage();

    expect(await screen.findByText(/Java 기초 · 시작일 2026-11-30/)).toBeInTheDocument();
    expect(getRoster).toHaveBeenCalledWith({ sessionId: 30 });

    expect(within(rowOf('확정자', '김확정')).getByText('E0011')).toBeInTheDocument();
    expect(within(rowOf('확정자', '김확정')).getByRole('checkbox')).toBeInTheDocument();
    expect(within(rowOf('확정자', '박수료')).getByText('수료')).toBeInTheDocument();
    expect(within(rowOf('확정자', '박수료')).queryByRole('checkbox')).not.toBeInTheDocument();

    const waitingRows = within(screen.getByRole('table', { name: '대기자' })).getAllByRole('row').slice(1);
    expect(waitingRows.map((r) => r.textContent)).toEqual(['1대기하나E0021', '2대기둘E0022']);
  });

  it('선택한 사원을 수료 처리하고, 수료 인원과 처리하지 않은 사원·사유를 보여 준다', async () => {
    getRoster.mockResolvedValue(ok(ROSTER));
    complete.mockResolvedValue(ok({ completed: [11], failed: [{ employeeId: 12, reason: 'ALREADY_COMPLETED' }] }));
    renderPage();

    fireEvent.click(within(await screen.findByRole('table', { name: '확정자' })).getByLabelText('김확정 선택'));
    fireEvent.click(screen.getByLabelText('이확정 선택'));
    fireEvent.click(screen.getByRole('button', { name: '선택한 2명 수료 처리' }));

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('1명을 수료 처리했습니다.');
    expect(status).toHaveTextContent('이확정 (E0012) — 이미 수료 처리되었습니다');
    expect(complete).toHaveBeenCalledWith({ sessionId: 30, completionRequest: { employeeIds: [11, 12] } });
    await waitFor(() => expect(getRoster).toHaveBeenCalledTimes(2)); // 처리 뒤 명단을 다시 불러온다
  });

  it('시작 전 회차(409)면 서버가 준 이유를 그대로 보여 준다', async () => {
    getRoster.mockResolvedValue(ok(ROSTER));
    complete.mockRejectedValue(
      apiError(409, 'SESSION_NOT_STARTED', '시작 전인 회차는 수료 처리할 수 없습니다: 30'),
    );
    renderPage();

    fireEvent.click(within(await screen.findByRole('table', { name: '확정자' })).getByLabelText('김확정 선택'));
    fireEvent.click(screen.getByRole('button', { name: '선택한 1명 수료 처리' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('시작 전인 회차는 수료 처리할 수 없습니다: 30');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('처리 중에는 체크박스를 막고, 성공하면 보낸 사원의 선택을 비운다', async () => {
    getRoster.mockResolvedValue(ok(ROSTER));
    let finish: (v: unknown) => void = () => {};
    complete.mockReturnValue(
      new Promise<unknown>((resolve) => (finish = resolve)) as ReturnType<typeof rosterApi.complete>,
    );
    renderPage();

    fireEvent.click(within(await screen.findByRole('table', { name: '확정자' })).getByLabelText('김확정 선택'));
    fireEvent.click(screen.getByRole('button', { name: '선택한 1명 수료 처리' }));

    expect(screen.getByLabelText('이확정 선택')).toBeDisabled();
    expect(screen.getByLabelText('확정자 전체 선택')).toBeDisabled();

    finish(ok({ completed: [11], failed: [] }));
    expect(await screen.findByRole('status')).toHaveTextContent('1명을 수료 처리했습니다.');
    expect(screen.getByRole('button', { name: '선택한 0명 수료 처리' })).toBeDisabled();
  });

  it('다시 불러온 명단에서 고를 수 없게 된 사원은 선택에서 뺀다', async () => {
    getRoster.mockResolvedValueOnce(ok(ROSTER));
    complete.mockRejectedValue(apiError(409, 'SESSION_NOT_STARTED', '시작 전'));
    // 처리 시도 뒤 다시 불러오면, 그 사이 다른 곳에서 김확정이 수료 처리되어 있다.
    getRoster.mockResolvedValue(
      ok({
        ...ROSTER,
        confirmed: ROSTER.confirmed!.map((e) => (e.employeeId === 11 ? { ...e, status: 'COMPLETED' as const } : e)),
      }),
    );
    renderPage();

    fireEvent.click(within(await screen.findByRole('table', { name: '확정자' })).getByLabelText('김확정 선택'));
    fireEvent.click(screen.getByLabelText('이확정 선택'));
    fireEvent.click(screen.getByRole('button', { name: '선택한 2명 수료 처리' }));

    expect(await screen.findByRole('button', { name: '선택한 1명 수료 처리' })).toBeInTheDocument();
  });

  it('선택하지 않으면 수료 처리 버튼을 막는다', async () => {
    getRoster.mockResolvedValue(ok(ROSTER));
    renderPage();

    expect(await screen.findByRole('button', { name: '선택한 0명 수료 처리' })).toBeDisabled();
  });

  it('403이면 관리자만 볼 수 있다고 안내한다', async () => {
    getRoster.mockRejectedValue(apiError(403, 'FORBIDDEN', '권한이 없습니다'));
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('관리자만 볼 수 있습니다.');
  });
});
