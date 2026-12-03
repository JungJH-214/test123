import { defineConfig } from 'vitest/config';

// auth.ts가 localStorage와 window 이벤트를 쓰므로 jsdom에서 돌린다.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
