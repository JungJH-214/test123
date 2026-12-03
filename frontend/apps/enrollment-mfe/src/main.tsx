import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MyEnrollmentsPage } from './pages/MyEnrollmentsPage';
import { RosterPage } from './pages/RosterPage';

/**
 * 단독 실행용 진입점(npm run dev). 셸 없이 내 신청 내역과 회차 명단만 띄워 본다.
 * 로그인 화면은 셸에만 있으므로, 단독 실행에서는 셸(3000)에서 로그인해 둔 토큰이 없으면 API가 401을 낸다.
 * 셸에 붙을 때는 이 파일을 쓰지 않고 remoteEntry.js로 노출한 화면만 쓴다. 테마는 셸이 맡는다.
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/my/enrollments" replace />} />
        <Route path="/my/enrollments" element={<MyEnrollmentsPage />} />
        <Route path="/admin/sessions/:sessionId/roster" element={<RosterPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
