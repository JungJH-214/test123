import type { CourseDetailResponse } from '@eduhub/api-client';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAdminCourse } from '../hooks/useAdminCourse';
import { AdminActionError, useAdminCourseActions } from '../hooks/useAdminCourseActions';
import { CourseFormPage } from './CourseFormPage';

vi.mock('../hooks/useAdminCourse', () => ({ useAdminCourse: vi.fn() }));
vi.mock('../hooks/useAdminCourseActions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/useAdminCourseActions')>()),
  useAdminCourseActions: vi.fn(),
}));

const OPEN: CourseDetailResponse = {
  id: 1,
  title: 'Java 기초',
  category: '개발',
  description: '입문',
  status: 'OPEN',
  sessions: [
    { id: 10, startDate: '2026-12-01', place: '본사 3층', capacity: 20, remainingSeats: 18, status: 'OPEN' },
    { id: 11, startDate: '2026-12-15', place: '온라인', capacity: 30, remainingSeats: 30, status: 'CLOSED' },
  ],
};

function actionsMock() {
  return {
    createCourse: vi.fn().mockResolvedValue({ id: 7 }),
    updateCourse: vi.fn().mockResolvedValue({}),
    closeCourse: vi.fn().mockResolvedValue({}),
    createSession: vi.fn().mockResolvedValue({}),
    updateSession: vi.fn().mockResolvedValue({}),
    closeSession: vi.fn().mockResolvedValue({}),
    pending: false,
  };
}

function renderAt(path: string, course: CourseDetailResponse | null = OPEN) {
  const actions = actionsMock();
  // 실제 훅처럼, 다시 불러오면 내용이 같아도 새 객체를 돌려준다.
  let current = course;
  const reload = vi.fn(() => {
    current = current ? { ...current } : current;
  });
  vi.mocked(useAdminCourseActions).mockReturnValue(actions);
  vi.mocked(useAdminCourse).mockImplementation(() => ({ data: current, loading: false, error: null, reload }));
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/courses/new" element={<CourseFormPage />} />
        <Route path="/admin/courses/:courseId/edit" element={<CourseFormPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return { actions, reload };
}

describe('CourseFormPage 등록', () => {
  beforeEach(() => vi.clearAllMocks());

  it('필수값이 비어 있으면 제출하지 않고 오류를 보여 준다', () => {
    const { actions } = renderAt('/admin/courses/new');

    fireEvent.click(screen.getByRole('button', { name: '등록' }));

    expect(screen.getAllByText('필수 입력입니다')).toHaveLength(2);
    expect(actions.createCourse).not.toHaveBeenCalled();
  });

  it('입력값을 다듬어 등록하고 수정 화면으로 이동한다', async () => {
    const { actions } = renderAt('/admin/courses/new');

    fireEvent.change(screen.getByRole('textbox', { name: '과정명' }), { target: { value: '  Kotlin 입문  ' } });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '분류' }));
    fireEvent.click(screen.getByRole('option', { name: '개발' }));
    fireEvent.click(screen.getByRole('button', { name: '등록' }));

    await waitFor(() =>
      expect(actions.createCourse).toHaveBeenCalledWith({ title: 'Kotlin 입문', category: '개발', description: undefined }),
    );
    // 수정 화면으로 이동하면 그 화면 제목이 보인다.
    expect(await screen.findByRole('heading', { name: '과정 수정' })).toBeInTheDocument();
  });

  it('서버가 거절하면 서버 메시지를 그대로 보여 준다', async () => {
    const { actions } = renderAt('/admin/courses/new');
    actions.createCourse.mockRejectedValue(new AdminActionError('과정명이 이미 있습니다'));

    fireEvent.change(screen.getByRole('textbox', { name: '과정명' }), { target: { value: 'Java' } });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '분류' }));
    fireEvent.click(screen.getByRole('option', { name: '개발' }));
    fireEvent.click(screen.getByRole('button', { name: '등록' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('과정명이 이미 있습니다');
  });
});

describe('CourseFormPage 수정', () => {
  beforeEach(() => vi.clearAllMocks());

  it('과정 값을 채우고, 회차 목록과 명단 링크를 보여 준다. 종료된 회차는 수정할 수 없다', () => {
    renderAt('/admin/courses/1/edit');

    expect(screen.getByRole('textbox', { name: '과정명' })).toHaveValue('Java 기초');
    const openRow = screen.getByText('본사 3층').closest('tr')!;
    expect(within(openRow).getByText('18/20')).toBeInTheDocument();
    expect(within(openRow).getByRole('link', { name: '명단' })).toHaveAttribute('href', '/admin/sessions/10/roster');
    expect(within(openRow).getByRole('button', { name: '수정' })).toBeEnabled();
    const closedRow = screen.getByText('온라인').closest('tr')!;
    expect(within(closedRow).getByRole('button', { name: '수정' })).toBeDisabled();
  });

  it('저장하면 과정 ID로 수정 요청을 보내고 다시 불러온다', async () => {
    const { actions, reload } = renderAt('/admin/courses/1/edit');

    fireEvent.change(screen.getByRole('textbox', { name: '과정명' }), { target: { value: 'Java 심화' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() =>
      expect(actions.updateCourse).toHaveBeenCalledWith(1, { title: 'Java 심화', category: '개발', description: '입문' }),
    );
    expect(reload).toHaveBeenCalled();
    expect(await screen.findByText('과정을 저장했습니다.')).toBeInTheDocument();
  });

  it('저장이 409로 거절되면 서버 메시지를 그대로 보여 주고 입력은 남긴다', async () => {
    const { actions, reload } = renderAt('/admin/courses/1/edit');
    actions.updateCourse.mockRejectedValue(new AdminActionError('종료된 과정은 수정할 수 없습니다: 1'));

    fireEvent.change(screen.getByRole('textbox', { name: '과정명' }), { target: { value: 'Java 심화' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByText('종료된 과정은 수정할 수 없습니다: 1')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '과정명' })).toHaveValue('Java 심화');
    expect(reload).not.toHaveBeenCalled();
  });

  it('과정 종료는 확인 후 요청하고 다시 불러온다', async () => {
    const { actions, reload } = renderAt('/admin/courses/1/edit');

    fireEvent.click(screen.getByRole('button', { name: '과정 종료' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '종료' }));

    await waitFor(() => expect(actions.closeCourse).toHaveBeenCalledWith(1));
    expect(reload).toHaveBeenCalled();
  });

  it('회차를 추가하면 과정 ID로 요청한다', async () => {
    const { actions } = renderAt('/admin/courses/1/edit');

    fireEvent.click(screen.getByRole('button', { name: '회차 추가' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/시작일/), { target: { value: '2027-01-10' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: '장소' }), { target: { value: '연수원' } });
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: '정원' }), { target: { value: '12' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    await waitFor(() =>
      expect(actions.createSession).toHaveBeenCalledWith(1, { startDate: '2027-01-10', place: '연수원', capacity: 12 }),
    );
  });

  it('종료된 과정은 "종료된 과정입니다"를 보여 주고 입력과 버튼을 막는다', () => {
    renderAt('/admin/courses/1/edit', { ...OPEN, status: 'CLOSED' });

    expect(screen.getByText('종료된 과정입니다.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '과정명' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '과정 종료' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '회차 추가' })).toBeDisabled();
    // 명단은 종료된 과정에서도 볼 수 있다(수료 처리 확인용).
    expect(screen.getAllByRole('link', { name: '명단' })).toHaveLength(2);
  });

  it('회차 종료는 확인 후 과정 ID와 회차 ID로 요청하고 다시 불러온다', async () => {
    const { actions, reload } = renderAt('/admin/courses/1/edit');

    const row = screen.getByText('본사 3층').closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: '종료' }));
    expect(within(screen.getByRole('dialog')).getByText(/2026-12-01 회차를 종료할까요/)).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '종료' }));

    await waitFor(() => expect(actions.closeSession).toHaveBeenCalledWith(1, 10));
    expect(reload).toHaveBeenCalled();
  });

  it('회차 종료 확인을 취소하면 요청하지 않는다', () => {
    const { actions } = renderAt('/admin/courses/1/edit');

    const row = screen.getByText('본사 3층').closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: '종료' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '취소' }));

    expect(actions.closeSession).not.toHaveBeenCalled();
  });

  it('회차를 수정하면 과정 ID와 회차 ID, 바꾼 값으로 요청한다', async () => {
    const { actions } = renderAt('/admin/courses/1/edit');

    const row = screen.getByText('본사 3층').closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: '수정' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: '정원' }), { target: { value: '25' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    await waitFor(() =>
      expect(actions.updateSession).toHaveBeenCalledWith(1, 10, {
        startDate: '2026-12-01',
        place: '본사 3층',
        capacity: 25,
      }),
    );
  });

  it('회차 저장이 거절되면 대화상자 안에 서버 메시지를 보여 준다', async () => {
    const { actions } = renderAt('/admin/courses/1/edit');
    actions.updateSession.mockRejectedValue(new AdminActionError('정원을 확정·수료 인원보다 작게 줄일 수 없습니다'));

    const row = screen.getByText('본사 3층').closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: '수정' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: '정원' }), { target: { value: '1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    expect(await within(dialog).findByText('정원을 확정·수료 인원보다 작게 줄일 수 없습니다')).toBeInTheDocument();
  });

  it('저장하지 않은 과정 입력은 회차를 추가한 뒤 다시 불러와도 남는다', async () => {
    const { actions, reload } = renderAt('/admin/courses/1/edit');

    fireEvent.change(screen.getByRole('textbox', { name: '과정명' }), { target: { value: '아직 저장 안 함' } });
    fireEvent.click(screen.getByRole('button', { name: '회차 추가' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/시작일/), { target: { value: '2027-01-10' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: '장소' }), { target: { value: '연수원' } });
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: '정원' }), { target: { value: '12' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    await waitFor(() => expect(actions.createSession).toHaveBeenCalled());
    expect(reload).toHaveBeenCalled();
    expect(await screen.findByText('회차를 추가했습니다.')).toBeInTheDocument();
    // 대화상자가 닫히는 동안에는 본문이 접근성 트리에서 잠시 숨겨진다.
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: '과정명' })).toHaveValue('아직 저장 안 함'),
    );
  });

  it('경로의 과정 ID가 올바르지 않으면 요청하지 않고 찾을 수 없다고 안내한다', () => {
    renderAt('/admin/courses/abc/edit');

    expect(screen.getByText('과정을 찾을 수 없습니다.')).toBeInTheDocument();
    expect(vi.mocked(useAdminCourse)).not.toHaveBeenCalled();
  });
});
