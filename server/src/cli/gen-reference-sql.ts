/**
 * 참조 데이터(역할·권한·역할별 권한·기능·개발용 상품) SQL 생성기.
 * 출력은 마이그레이션 파일에 그대로 넣는다 → 모든 환경(LOCAL~PRODUCTION)에 같은 값.
 * tests/integration/reference-data.test.ts 가 DB 값과 shared-contracts 코드가 같은지 확인한다.
 *   사용: npx tsx src/cli/gen-reference-sql.ts > prisma/migrations/<이름>/migration.sql
 */
import { ADMIN_ROLES, FEATURES, PERMISSIONS, PLAN_CODES, PLAN_FEATURES, ROLE_PERMISSIONS } from '@brainpark/shared-contracts';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const ROLE_DESC: Record<string, string> = {
  PLAYER: '플레이어 (RPG 플레이·학습)',
  PARENT: '부모 회원 (자녀 관리·교육 서비스)',
  SUPER_ADMIN: '최고 관리자 (시스템·관리자 권한 관리)',
  GAME_OPERATOR: '게임 콘텐츠·밸런스 관리',
  EDUCATION_OPERATOR: '공식 문제은행·교육 콘텐츠 관리',
  CUSTOMER_SUPPORT: '회원 문의·제한된 계정 관리',
  BILLING_OPERATOR: '결제·구독·환불 관리',
  ANALYTICS_VIEWER: '집계 통계 조회',
};
const out: string[] = ['-- ONLINE-01 참조 데이터 (src/cli/gen-reference-sql.ts 로 생성, 직접 고치지 말 것)'];
out.push('INSERT INTO "permissions" ("code","description") VALUES');
out.push(Object.entries(PERMISSIONS).map(([c, d]) => `  (${q(c)}, ${q(d)})`).join(',\n') + ';');
out.push('INSERT INTO "roles" ("code","description","is_admin") VALUES');
out.push(Object.keys(ROLE_PERMISSIONS).map((r) => `  (${q(r)}, ${q(ROLE_DESC[r]!)}, ${(ADMIN_ROLES as readonly string[]).includes(r)})`).join(',\n') + ';');
out.push('INSERT INTO "role_permissions" ("role_code","permission_code") VALUES');
out.push(Object.entries(ROLE_PERMISSIONS).flatMap(([r, ps]) => ps.map((p) => `  (${q(r)}, ${q(p)})`)).join(',\n') + ';');
out.push('INSERT INTO "features" ("code","description","is_free") VALUES');
out.push(Object.entries(FEATURES).map(([c, f]) => `  (${q(c)}, ${q(f.description)}, ${f.free})`).join(',\n') + ';');
const PLAN_NAME: Record<string, string> = { FREE: '무료', PLUS: '플러스 (개발용, 가격 미정)', FAMILY: '패밀리 (개발용, 가격 미정)' };
out.push('INSERT INTO "subscription_plans" ("id","code","name","is_dev_only","active") VALUES');
out.push(PLAN_CODES.map((p) => `  (gen_random_uuid(), ${q(p)}, ${q(PLAN_NAME[p]!)}, ${p !== 'FREE'}, true)`).join(',\n') + ';');
for (const p of PLAN_CODES) {
  out.push(`INSERT INTO "plan_features" ("plan_id","feature_code","usage_limit") SELECT "id", f.code, NULL FROM "subscription_plans", (VALUES ${PLAN_FEATURES[p].map((f) => `(${q(f)})`).join(', ')}) AS f(code) WHERE "subscription_plans"."code" = ${q(p)};`);
}
console.log(out.join('\n'));
