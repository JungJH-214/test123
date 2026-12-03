import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStore, type CourseDetailResponse, type SessionResponse, type UserResponse } from '@eduhub/api-client';
import type { ReactNode } from 'react';
import { useCourseDetail, type UseCourseDetailResult } from '../hooks/useCourseDetail';
import { CourseDetailPage } from './CourseDetailPage';

vi.mock('../hooks/useCourseDetail', () => ({
  useCourseDetail: vi.fn(),
}));

const mockedUseCourseDetail = vi.mocked(useCourseDetail);

const base: UseCourseDetailResult = { data: null, loading: false, error: null, notFound: false, reload: vi.fn() };

const COURSE: CourseDetailResponse = {
  id: 1,
  title: 'Java 기초',
  category: '개발',
  description: '자바 입문 과정',
  status: 'OPEN',
  sessions: [
    { id: 10, startDate: '2026-12-01', place: '본사 3층', capacity: 20, remainingSeats: 15, status: 'OPEN' },
    { id: 11, startDate: '2026-06-01', place: '연수원', capacity: 30, remainingSeats: 0, status: 'CLOSED' },
  ],
};

// 로그인 상태는 셸이 공유 토큰 저장소에 남긴다. 테스트도 같은 저장소에 넣어 흉내 낸다.
function givenUser(user: UserResponse | null) {
  if (user) {
    tokenStore.save('test-token', user);
  } else {
    tokenStore.clear();
  }
}

type RenderSessionAction = (session: SessionResponse, onChanged: () => void) => ReactNode;

// 셸이 넘기는 신청 버튼 대신 회차 id를 단 가짜 버튼을 그린다.
const fakeAction: RenderSessionAction = (session, onChanged) => (
  <button type="button" onClick={onChanged}>
    신청-{session.id}
  </button>
);

function renderAt(path: string, renderSessionAction?: RenderSessionAction) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<div>목록 화면</div>} />
        <Route path="/courses/:courseId" element={<CourseDetailPage renderSessionAction={renderSessionAction} />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CourseDetailPage', () => {
  beforeEach(() => {
    mockedUseCourseDetail.mockReset();
    givenUser(null);
  });

  it('URL의 id로 훅을 부른다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, loading: true });

    renderAt('/courses/7');

    expect(mockedUseCourseDetail).toHaveBeenCalledWith(7);
  });

  it('과정 정보와 회차 목록을 보여 준다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, data: COURSE });

    renderAt('/courses/1');

    expect(screen.getByRole('heading', { name: 'Java 기초' })).toBeInTheDocument();
    expect(screen.getByText('분류: 개발')).toBeInTheDocument();
    expect(screen.getByText('자바 입문 과정')).toBeInTheDocument();

    const rows = within(screen.getByRole('table', { name: '회차 목록' })).getAllByRole('row');
    expect(rows).toHaveLength(3); // 헤더 + 회차 2개
    expect(within(rows[1]).getByText('2026-12-01')).toBeInTheDocument();
    expect(within(rows[1]).getByText('본사 3층')).toBeInTheDocument();
    expect(within(rows[1]).getByText('15/20')).toBeInTheDocument();
    expect(within(rows[1]).getByText('모집 중')).toBeInTheDocument();
    expect(within(rows[2]).getByText('종료')).toBeInTheDocument();
  });

  it('운영 중 과정의 모집 중 회차에만 셸이 넘긴 동작을 그리고, 동작이 회차 정보를 바꾸면 다시 불러온다', () => {
    const reload = vi.fn();
    mockedUseCourseDetail.mockReturnValue({ ...base, data: COURSE, reload });

    renderAt('/courses/1', fakeAction);

    expect(screen.getByRole('columnheader', { name: '신청' })).toBeInTheDocument();
    const rows = within(screen.getByRole('table', { name: '회차 목록' })).getAllByRole('row');
    fireEvent.click(within(rows[1]).getByRole('button', { name: '신청-10' }));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(within(rows[2]).queryByRole('button')).not.toBeInTheDocument();
    expect(within(rows[2]).getByText('-')).toBeInTheDocument();
  });

  it('셸이 동작을 넘기지 않으면(단독 실행) 신청 칸을 그리지 않는다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, data: COURSE });

    renderAt('/courses/1');

    expect(screen.queryByRole('columnheader', { name: '신청' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /신청/ })).not.toBeInTheDocument();
  });

  it('종료된 과정이면 종료 표시를 하고 신청 버튼을 두지 않는다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, data: { ...COURSE, status: 'CLOSED' } });

    renderAt('/courses/1', fakeAction);

    expect(screen.getByText('종료된 과정입니다. 신청할 수 없습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: '신청' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /신청-/ })).not.toBeInTheDocument();
  });

  it('관리자에게는 과정 수정 버튼과 회차별 명단 링크를 보여 준다', () => {
    givenUser({ id: 3, employeeNo: 'A0001', name: '관리자', role: 'ADMIN' });
    mockedUseCourseDetail.mockReturnValue({ ...base, data: COURSE });

    renderAt('/courses/1');

    expect(screen.getByRole('link', { name: '과정 수정' })).toHaveAttribute('href', '/admin/courses/1/edit');
    const rosterLinks = screen.getAllByRole('link', { name: '명단' });
    expect(rosterLinks.map((a) => a.getAttribute('href'))).toEqual([
      '/admin/sessions/10/roster',
      '/admin/sessions/11/roster',
    ]);
  });

  it('사원에게는 관리 버튼을 보여 주지 않는다', () => {
    givenUser({ id: 1, employeeNo: 'E0001', name: '사원1', role: 'EMPLOYEE' });
    mockedUseCourseDetail.mockReturnValue({ ...base, data: COURSE });

    renderAt('/courses/1');

    expect(screen.queryByRole('link', { name: '과정 수정' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '명단' })).not.toBeInTheDocument();
  });

  it('회차가 없으면 안내를 보여 준다', () => {
    mockedUseCourseDetail.mockReturnValue({
      ...base,
      data: { id: 1, title: 'Java 기초', category: '개발', status: 'OPEN', sessions: [] },
    });

    renderAt('/courses/1');

    expect(screen.getByText('등록된 회차가 없습니다.')).toBeInTheDocument();
  });

  it('불러오는 중에는 로딩 표시를 보여 준다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, loading: true });

    renderAt('/courses/1');

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('과정이 없으면 찾을 수 없다고 안내한다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, notFound: true });

    renderAt('/courses/999');

    expect(screen.getByRole('alert')).toHaveTextContent('과정을 찾을 수 없습니다.');
  });

  it('에러가 나면 메시지를 보여 준다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, error: new Error('Network Error') });

    renderAt('/courses/1');

    expect(screen.getByRole('alert')).toHaveTextContent('과정 정보를 불러오지 못했습니다. (Network Error)');
  });

  it('다시 불러오기에 실패해도 보여 주던 과정과 회차는 남기고 경고만 보여 준다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, data: COURSE, error: new Error('Network Error') });

    renderAt('/courses/1');

    expect(screen.getByRole('heading', { name: 'Java 기초' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: '회차 목록' })).toBeInTheDocument();
    expect(screen.getByText(/최신 정보를 불러오지 못했습니다/)).toBeInTheDocument();
  });

  it('목록으로 버튼을 누르면 목록으로 돌아간다', () => {
    mockedUseCourseDetail.mockReturnValue({ ...base, notFound: true });

    renderAt('/courses/999');
    fireEvent.click(screen.getByRole('button', { name: '목록으로' }));

    expect(screen.getByText('목록 화면')).toBeInTheDocument();
  });
});
