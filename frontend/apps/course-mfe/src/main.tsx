import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { CourseListPage } from './pages/CourseListPage';

/**
 * 단독 실행용 진입점(npm run dev). 셸 없이 과정 목록·상세만 띄워 본다.
 * 셸에 붙을 때는 이 파일을 쓰지 않고 remoteEntry.js로 노출한 화면만 쓴다. 테마·로그인은 셸이 맡는다.
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CourseListPage />} />
        <Route path="/courses/:courseId" element={<CourseDetailPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
