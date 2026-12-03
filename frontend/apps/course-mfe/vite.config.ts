import { federation } from '@module-federation/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// 개발·미리보기 모두 /api 요청을 백엔드로 넘긴다 (CORS 설정 없이 호출)
const apiProxy = { '/api': 'http://localhost:8080' };

/** 셸과 같은 singleton 목록. api-client는 토큰 저장소와 http 인스턴스를 셸과 공유해야 한다. */
const singleton = { singleton: true };

/**
 * course-mfe(원격). 셸이 http://localhost:3001/remoteEntry.js로 불러간다.
 * 신청 버튼은 enrollment-mfe 것이라 여기서 import하지 않고, 셸이 CourseDetailPage의 renderSessionAction으로 넘긴다.
 */
export default defineConfig(({ mode }) => ({
  // 배포(build:deploy = --mode deploy)에서는 셸 서버의 /mfe/course/ 아래에 놓인다(scripts/deploy-frontend.ps1).
  // 청크·자산 주소가 그 경로를 가리키도록 base를 맞춘다. 개발에서는 루트(/) 그대로.
  base: mode === 'deploy' ? '/mfe/course/' : '/',
  plugins: [
    react(),
    federation({
      name: 'courseMfe',
      filename: 'remoteEntry.js',
      exposes: {
        './CourseListPage': './src/pages/CourseListPage.tsx',
        './CourseDetailPage': './src/pages/CourseDetailPage.tsx',
        './CourseFormPage': './src/pages/CourseFormPage.tsx',
        // 관리 과정 목록(/admin)도 셸이 라우팅하므로 함께 노출한다
        './AdminCourseListPage': './src/pages/admin/AdminCourseListPage.tsx',
      },
      shared: {
        react: singleton,
        'react-dom': singleton,
        'react-router-dom': singleton,
        '@mui/material': singleton,
        '@emotion/react': singleton,
        '@eduhub/api-client': singleton,
      },
      dts: false,
    }),
  ],
  server: {
    port: 3001,
    strictPort: true,
    proxy: apiProxy,
  },
  preview: {
    port: 3001,
    strictPort: true,
    proxy: apiProxy,
  },
  build: {
    // Module Federation이 최상위 await를 쓴다
    target: 'esnext',
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
}));
