/**
 * Brain Park 온라인 플랫폼 공통 계약 (ONLINE-01)
 * - 서버가 이 값을 기준으로 권한을 검사하고, DB 참조 데이터(역할·권한·기능·상품) 마이그레이션과 일치하는지 테스트로 확인한다.
 * - 클라이언트(게임·부모 웹·관리자 웹)는 표시용으로만 쓴다. 화면에서 메뉴를 숨기는 것은 보안 기능이 아니다.
 */
export * from './codes.ts';
export * from './schemas.ts';
export { toJSONSchema } from 'zod';
