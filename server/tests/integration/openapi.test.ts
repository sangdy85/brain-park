/** API 명세와 실제 서버 경로가 같은지 (문서·구현 일치), 설계 전용 API 는 실제로 없는지 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeEnv, type TestEnv } from '../helpers.ts';
import { DESIGNED_ONLY, OPERATIONS, buildSpec } from '../../src/cli/gen-openapi.ts';

let env: TestEnv;
const routes: string[] = [];
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => env.close());

describe('OpenAPI 명세', () => {
  it('OAS-01 명세의 구현 API 와 서버에 등록된 경로가 정확히 같다', async () => {
    for (const op of OPERATIONS) {
      const url = '/api/v1' + op.path.replace(/\{(\w+)\}/g, (_m, n) => (n === 'feature' ? 'PARENT_BASIC_DASHBOARD' : '00000000-0000-4000-8000-000000000000'));
      const found = env.app.hasRoute({ method: op.method.toUpperCase() as 'GET', url: '/api/v1' + op.path.replace(/\{(\w+)\}/g, ':$1') });
      expect(found, `${op.method} ${op.path}`).toBe(true);
      routes.push(url);
    }
    // 반대 방향: 서버에 등록된 경로 집합 = 명세 집합
    const spec = OPERATIONS.map((o) => `${o.method.toUpperCase()} /api/v1${o.path.replace(/\{(\w+)\}/g, ':$1')}`).sort();
    expect([...env.app.registeredRoutes].sort()).toEqual(spec);
  });

  it('OAS-02 설계 전용 API 는 서버에 없음 (실제 동작하는 것처럼 보이지 않음)', async () => {
    for (const d of DESIGNED_ONLY) {
      const [m, p] = d.split(' ') as [string, string];
      expect(env.app.hasRoute({ method: m as 'GET', url: '/api/v1' + p.replace(/\{(\w+)\}/g, ':$1') }), d).toBe(false);
    }
  });

  it('OAS-03 저장소의 openapi.json 이 최신 (npx tsx src/cli/gen-openapi.ts 로 재생성)', () => {
    const onDisk = JSON.parse(readFileSync('../docs/online-platform/openapi.json', 'utf8'));
    expect(onDisk).toEqual(JSON.parse(JSON.stringify(buildSpec())));
  });
});
