import { UserResponseRoleEnum } from '@eduhub/api-client';
import { AppBar, Box, Button, CircularProgress, Toolbar, Typography } from '@mui/material';
import { lazy } from 'react';
import { Link as RouterLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { LOGIN_PATH, LoginLocationState, useAuth } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { RemoteBoundary } from './components/RemoteBoundary';
import { LoginPage } from './pages/LoginPage';

// 원격 화면 (Module Federation). 원격 앱이 꺼져 있으면 RemoteBoundary가 안내를 보여 준다.
const CourseListPage = lazy(() => import('courseMfe/CourseListPage').then((m) => ({ default: m.CourseListPage })));
const CourseDetailPage = lazy(() => import('courseMfe/CourseDetailPage'));
const CourseFormPage = lazy(() => import('courseMfe/CourseFormPage'));
const AdminCourseListPage = lazy(() => import('courseMfe/AdminCourseListPage'));
const EnrollButton = lazy(() => import('enrollmentMfe/EnrollButton'));
const MyEnrollmentsPage = lazy(() => import('enrollmentMfe/MyEnrollmentsPage'));
const RosterPage = lazy(() => import('enrollmentMfe/RosterPage'));

export const MY_ENROLLMENTS_PATH = '/my/enrollments';

const COURSE = '과정 앱(course-mfe)';
const ENROLLMENT = '신청 앱(enrollment-mfe)';

/** 신청 버튼 자리의 작은 로딩 표시. */
const BUTTON_FALLBACK = <CircularProgress size={20} aria-label="신청 버튼을 불러오는 중" />;

/** 과정 상세에 회차별 신청 버튼(enrollment-mfe)을 조립한다. 신청하면 상세를 다시 불러온다. */
function CourseDetailRoute() {
  return (
    <RemoteBoundary name={COURSE}>
      <CourseDetailPage
        renderSessionAction={(session, onChanged) =>
          session.id == null ? null : (
            <RemoteBoundary name={ENROLLMENT} fallback={BUTTON_FALLBACK}>
              <EnrollButton sessionId={session.id} onEnrolled={onChanged} />
            </RemoteBoundary>
          )
        }
      />
    </RemoteBoundary>
  );
}

/** 다른 과정으로 이동하면 입력 상태를 새로 시작하도록 key를 과정 ID로 둔다. */
function CourseFormEditRoute() {
  const { courseId } = useParams();
  return <CourseFormPage key={courseId} />;
}

/** 다른 회차로 이동하면 선택·결과를 새로 시작하도록 key를 회차 ID로 둔다(다른 회차 사원을 수료 처리하지 않게). */
function RosterRoute() {
  const { sessionId } = useParams();
  return <RosterPage key={sessionId} />;
}

/** 예전 관리 주소 /admin/courses/:id → 과정 수정 화면. */
function LegacyAdminCourseRedirect() {
  const id = Number(useParams().courseId);
  return <Navigate to={Number.isInteger(id) && id > 0 ? `/admin/courses/${id}/edit` : '/admin'} replace />;
}

export function App() {
  return (
    <>
      <TopBar />
      <Routes>
        <Route
          path="/"
          element={
            <RemoteBoundary name={COURSE}>
              <CourseListPage />
            </RemoteBoundary>
          }
        />
        <Route path="/courses/:courseId" element={<CourseDetailRoute />} />
        <Route path={LOGIN_PATH} element={<LoginPage />} />
        <Route
          path={MY_ENROLLMENTS_PATH}
          element={
            <RequireAuth>
              <RemoteBoundary name={ENROLLMENT}>
                <MyEnrollmentsPage />
              </RemoteBoundary>
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth admin>
              <RemoteBoundary name={COURSE}>
                <AdminCourseListPage />
              </RemoteBoundary>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/courses/new"
          element={
            <RequireAuth admin>
              <RemoteBoundary name={COURSE}>
                <CourseFormPage />
              </RemoteBoundary>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/courses/:courseId/edit"
          element={
            <RequireAuth admin>
              <RemoteBoundary name={COURSE}>
                <CourseFormEditRoute />
              </RemoteBoundary>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/courses/:courseId"
          element={
            <RequireAuth admin>
              <LegacyAdminCourseRedirect />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/sessions/:sessionId/roster"
          element={
            <RequireAuth admin>
              <RemoteBoundary name={ENROLLMENT}>
                <RosterRoute />
              </RemoteBoundary>
            </RequireAuth>
          }
        />
      </Routes>
    </>
  );
}

/** 상단 바. 로그인 상태와 권한에 따라 메뉴가 바뀐다 (NFR-03). */
function TopBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // 로그인 버튼을 누르면 지금 화면으로 돌아오게 한다. 로그인 화면에서는 기존 state를 그대로 둔다.
  const loginState: LoginLocationState | undefined =
    location.pathname === LOGIN_PATH ? (location.state as LoginLocationState | null) ?? undefined : { from: location };

  return (
    <AppBar position="static">
      <Toolbar sx={{ gap: 1 }}>
        <Typography variant="h6" component="div" sx={{ mr: 2 }}>
          EduHub
        </Typography>
        <Button color="inherit" component={RouterLink} to="/">
          교육과정
        </Button>
        {user && (
          <Button color="inherit" component={RouterLink} to={MY_ENROLLMENTS_PATH}>
            내 신청 내역
          </Button>
        )}
        {user?.role === UserResponseRoleEnum.Admin && (
          <Button color="inherit" component={RouterLink} to="/admin">
            과정 등록
          </Button>
        )}
        <Box sx={{ flexGrow: 1 }} />
        {user ? (
          <>
            <Typography variant="body2">{user.name}</Typography>
            <Button color="inherit" onClick={handleLogout}>
              로그아웃
            </Button>
          </>
        ) : (
          <Button color="inherit" component={RouterLink} to={LOGIN_PATH} state={loginState}>
            로그인
          </Button>
        )}
      </Toolbar>
    </AppBar>
  );
}
