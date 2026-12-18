#!/usr/bin/env bash
# Brain Park 온라인 DB 복구 (pg_restore). 대상 DB 의 기존 내용을 지우고 백업으로 바꾼다.
# 사용: RESTORE_DATABASE_URL=postgresql://.../brainpark_restore bash infra/scripts/db-restore.sh <백업파일.dump> --yes
#  - SHA-256 이 백업 때와 같아야 진행
#  - 대상 DB 이름이 _prod/_production 으로 끝나거나 APP_ENV=PRODUCTION 이면 거부 (운영 복구는 별도 승인 절차)
set -euo pipefail
FILE="${1:?백업 파일 경로}"; CONFIRM="${2:-}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL 이 필요합니다}"
[[ "${APP_ENV:-}" == "PRODUCTION" ]] && { echo "거부: 운영 환경 복구는 이 스크립트로 하지 않습니다"; exit 2; }
DB_NAME="$(RESTORE_DATABASE_URL="$RESTORE_DATABASE_URL" node -e 'console.log(new URL(process.env.RESTORE_DATABASE_URL).pathname.slice(1))')"
[[ "$DB_NAME" =~ _(prod|production)$ ]] && { echo "거부: 운영 DB 이름($DB_NAME)"; exit 2; }
[[ "$CONFIRM" == "--yes" ]] || { echo "대상 DB '$DB_NAME' 의 내용이 백업으로 바뀝니다. 계속하려면 --yes"; exit 2; }
[[ -f "$FILE.sha256" ]] || { echo "체크섬 파일이 없습니다: $FILE.sha256"; exit 2; }
[[ "$(sha256sum "$FILE" | awk '{print $1}')" == "$(cat "$FILE.sha256")" ]] || { echo "거부: 백업 파일 체크섬 불일치"; exit 2; }
# 감사 로그 테이블의 TRUNCATE·DELETE 금지 트리거 때문에 --clean 대신 스키마를 새로 만든 뒤 복원
psql --quiet --dbname="$RESTORE_DATABASE_URL" -v ON_ERROR_STOP=1 -c 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;'
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$RESTORE_DATABASE_URL" "$FILE"
echo "복구 완료: $FILE → $DB_NAME"
