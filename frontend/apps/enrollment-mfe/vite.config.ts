import { federation } from '@module-federation/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// 개발·미리보기 모두 /api 요청을 백엔드로 넘긴다 (CORS 설정 없이 호출)
const apiProxy = { '/api': 'http://localhost:8080' };

/** 셸과 같은 singleton 목록. api-client는 토큰 저장소와 http 인스턴스를 셸과 공유해야 한다. */
const singleton = { singleton: true };

/**
 * enrollment-mfe(원격). 셸이 http://localhost:3002/remoteEntry.js로 불러간다.
 * 신청 버튼은 셸이 과정 상세(course-mfe)의 회차 행에 끼워 넣는다. 로그인은 셸이 맡고, 여기서는 공유 토큰 저장소만 읽는다.
 */
export default defineConfig(({ mode }) => ({
  // 배포(build:deploy = --mode deploy)에서는 셸 서버의 /mfe/enrollment/ 아래에 놓인다(scripts/deploy-frontend.ps1).
  // 청크·자산 주소가 그 경로를 가리키도록 base를 맞춘다. 개발에서는 루트(/) 그대로.
  base: mode === 'deploy' ? '/mfe/enrollment/' : '/',
  plugins: [
    react(),
    federation({
      name: 'enrollmentMfe',
      filename: 'remoteEntry.js',
      exposes: {
        './EnrollButton': './src/components/EnrollButton.tsx',
        './MyEnrollmentsPage': './src/pages/MyEnrollmentsPage.tsx',
        './RosterPage': './src/pages/RosterPage.tsx',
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
    port: 3002,
    strictPort: true,
    proxy: apiProxy,
  },
  preview: {
    port: 3002,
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
