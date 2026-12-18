#!/usr/bin/env bash
# Brain Park 온라인 DB 백업 (pg_dump custom 형식 + SHA-256). LOCAL·TEST·STAGING 용 절차.
# 사용: DATABASE_URL=postgresql://... bash infra/scripts/db-backup.sh [출력폴더]
#  - 비밀번호는 명령줄·로그에 남기지 않도록 DATABASE_URL 환경 변수로만 받는다
#  - 운영 DB 백업은 운영 인프라(관리형 DB 스냅숏·PITR)로 하며, 이 스크립트를 운영에 쓰려면 별도 승인
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL 이 필요합니다}"
OUT_DIR="${1:-$(dirname "$0")/../../server/.backups}"
mkdir -p "$OUT_DIR"; chmod 700 "$OUT_DIR"
DB_NAME="$(node -e 'console.log(new URL(process.env.DATABASE_URL).pathname.slice(1))')"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$OUT_DIR/${DB_NAME}-${STAMP}.dump"
command -v pg_dump >/dev/null || { echo "pg_dump 가 필요합니다 (PostgreSQL 16 클라이언트)"; exit 2; }
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$FILE"
chmod 600 "$FILE"
sha256sum "$FILE" | awk '{print $1}' > "$FILE.sha256"
echo "백업 완료: $FILE ($(du -h "$FILE" | cut -f1)), sha256 $(cat "$FILE.sha256")"
