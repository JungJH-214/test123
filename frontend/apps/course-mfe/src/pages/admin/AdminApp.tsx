import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { courseEditPath, isValidId } from '../../routes';
import { AdminCourseListPage } from './AdminCourseListPage';

/**
 * 관리 화면 라우트 (FR-03). `/admin/*` 아래에 붙는다.
 * - /admin → 과정 목록
 * - /admin/courses/{id} → 예전 주소. 과정 수정 화면(/admin/courses/{id}/edit)으로 보낸다
 *
 * 과정 등록·수정(`CourseFormPage`)과 회차 명단(`RosterPage`)은 App.tsx에 직접 라우트가 있다.
 * 관리자만 들어올 수 있게 App.tsx에서 `RequireAuth admin`으로 감싼다 (NFR-03).
 */
export function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<AdminCourseListPage />} />
      <Route path="courses/:id" element={<LegacyCourseRedirect />} />
    </Routes>
  );
}

function LegacyCourseRedirect() {
  const courseId = Number(useParams().id);
  return <Navigate to={isValidId(courseId) ? courseEditPath(courseId) : '/admin'} replace />;
}
