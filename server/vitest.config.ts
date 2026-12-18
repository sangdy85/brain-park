import { defineConfig } from 'vitest/config';

// 통합 테스트는 실제 PostgreSQL 테스트 DB(TEST_DATABASE_URL, 이름이 _test 로 끝나야 함)를 쓴다.
// 같은 DB 를 쓰므로 파일을 순서대로 실행한다.
export default defineConfig({
  test: {
    globalSetup: ['tests/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    reporters: ['default', 'json'],
    outputFile: { json: 'test-results/vitest.json' },
  },
});
