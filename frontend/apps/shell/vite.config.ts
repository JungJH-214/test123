import { federation } from '@module-federation/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// 개발·미리보기 모두 /api 요청을 백엔드로 넘긴다 (CORS 설정 없이 호출)
const apiProxy = { '/api': 'http://localhost:8080' };

/** 모든 앱이 한 벌만 쓰는 라이브러리. api-client는 토큰 저장소와 http 인스턴스를 공유해야 하므로 반드시 singleton. */
const singleton = { singleton: true };

/**
 * 원격 앱 remoteEntry.js 주소.
 * - 개발(dev, 기본 build): 각 앱의 개발 서버(3001, 3002)
 * - 배포(build:deploy = --mode deploy): 셸과 같은 서버의 /mfe/<앱>/ (scripts/deploy-frontend.ps1이 run/web/mfe/<앱>에 둔다)
 */
function remoteEntries(mode: string) {
  if (mode === 'deploy') {
    return {
      course: '/mfe/course/remoteEntry.js',
      enrollment: '/mfe/enrollment/remoteEntry.js',
    };
  }
  return {
    course: 'http://localhost:3001/remoteEntry.js',
    enrollment: 'http://localhost:3002/remoteEntry.js',
  };
}

/**
 * 셸(호스트). 로그인·레이아웃·라우팅을 맡고, 화면은 원격 MFE에서 불러온다.
 * - courseMfe(3001): 과정 목록·상세·등록/수정, 관리 과정 목록
 * - enrollmentMfe(3002): 신청 버튼, 내 신청 내역, 회차 명단
 */
export default defineConfig(({ mode }) => {
  const entries = remoteEntries(mode);
  return {
    plugins: [
      react(),
      federation({
        name: 'shell',
        remotes: {
          courseMfe: {
            type: 'module',
            name: 'courseMfe',
            entry: entries.course,
          },
          enrollmentMfe: {
            type: 'module',
            name: 'enrollmentMfe',
            entry: entries.enrollment,
          },
        },
        shared: {
          react: singleton,
          'react-dom': singleton,
          'react-router-dom': singleton,
          '@mui/material': singleton,
          '@emotion/react': singleton,
          '@eduhub/api-client': singleton,
        },
        // 원격 타입은 src/remotes.d.ts에 직접 선언한다
        dts: false,
      }),
    ],
    server: {
      port: 3000,
      strictPort: true,
      proxy: apiProxy,
    },
    preview: {
      port: 3000,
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
  };
});
