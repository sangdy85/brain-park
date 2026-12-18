# 15. 백업·복구 가이드

스크립트: `infra/scripts/` — PostgreSQL 16 클라이언트(`pg_dump`, `pg_restore`, `psql`) 필요. 비밀번호는 환경 변수(연결 주소)로만 받는다.

## 1. 백업

```bash
DATABASE_URL=postgresql://…/brainpark_dev bash infra/scripts/db-backup.sh            # → server/.backups/<db>-<UTC시각>.dump + .sha256
```

- 형식: `pg_dump --format=custom --no-owner --no-privileges`, 파일 권한 600, 폴더 700, SHA-256 함께 저장
- `server/.backups/` 는 Git 제외

## 2. 복구

```bash
RESTORE_DATABASE_URL=postgresql://…/brainpark_restore bash infra/scripts/db-restore.sh <파일.dump> --yes
```

- 체크섬이 다르면 거부, `--yes` 없으면 거부, DB 이름이 `_prod`/`_production` 이거나 `APP_ENV=PRODUCTION` 이면 거부
- 감사 로그 테이블의 TRUNCATE·DELETE 금지 트리거 때문에 `--clean` 대신 대상 스키마를 새로 만든 뒤 복원한다

## 3. 실제 복구 검사 (2026-12-18 실행)

```bash
DATABASE_URL=…/brainpark_dev RESTORE_DATABASE_URL=…/brainpark_restore_check bash infra/scripts/verify-backup-restore.sh
```

절차: 백업 → 별도 DB 로 복구 → 테이블 22개(마이그레이션 기록 포함)의 행 수와 전체 행 내용 해시(md5)를 원본과 비교 → 복구본에서 감사 로그 수정 금지 트리거가 살아 있는지 확인.

결과 (예시 데이터: 계정 6, 연결 2, 동의 2, 관리자 1, 감사 로그 1 + 참조 데이터):

```
RESULT: PASS — 테이블 22개 행 수·내용 해시 모두 일치
복구본 감사 로그 수정 금지 트리거: 유지
```

전체 출력: `13-test-report.md` 부록 B.

## 4. 운영 (준비 사항, 미실행)

- 관리형 DB 의 자동 스냅숏 + 시점 복구(PITR)를 1차로, 이 스크립트는 논리 백업(이전·검증)용 2차로.
- 복구 훈련: 분기 1회 스테이징으로 복구 후 위 검사 스크립트 실행.
- 운영 백업 파일은 암호화 저장소에, 접근은 운영 담당자만.
- 운영 DB 복구는 이 스크립트로 하지 않는다 (별도 승인 절차).
