#!/usr/bin/env bash
# 백업 → 별도 DB 로 복구 → 테이블별 행 수·내용 해시 비교 (지침 17.6 "DB 백업 및 실제 복구 검사")
# 사용: DATABASE_URL=<원본> RESTORE_DATABASE_URL=<…_restore_check> bash infra/scripts/verify-backup-restore.sh
set -euo pipefail
: "${DATABASE_URL:?}"; : "${RESTORE_DATABASE_URL:?}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$(mktemp -d)"
bash "$HERE/db-backup.sh" "$OUT" | tee "$OUT/backup.log"
FILE="$(ls "$OUT"/*.dump)"
bash "$HERE/db-restore.sh" "$FILE" --yes
SQL="SELECT string_agg(t || ':' || n || ':' || h, E'\n' ORDER BY t) FROM (
  SELECT c.relname t,
    (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) n FROM %I', c.relname), false, true, '')))[1]::text n,
    (xpath('/row/h/text()', query_to_xml(format('SELECT md5(coalesce(string_agg(x::text, ''|'' ORDER BY x::text), '''')) h FROM %I x', c.relname), false, true, '')))[1]::text h
  FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace WHERE s.nspname='public' AND c.relkind='r') q;"
psql -At --dbname="$DATABASE_URL" -c "$SQL" > "$OUT/source.txt"
psql -At --dbname="$RESTORE_DATABASE_URL" -c "$SQL" > "$OUT/restored.txt"
echo "--- 원본 (테이블:행 수:내용 해시)"; cat "$OUT/source.txt"
if diff -u "$OUT/source.txt" "$OUT/restored.txt"; then
  echo "RESULT: PASS — 테이블 $(wc -l < "$OUT/source.txt")개 행 수·내용 해시 모두 일치"
else
  echo "RESULT: FAIL — 원본과 복구본이 다릅니다"; exit 1
fi
# 복구본에서도 감사 로그 수정 금지 트리거가 살아 있는지
if psql -At --dbname="$RESTORE_DATABASE_URL" -c "DELETE FROM admin_audit_logs" 2>/dev/null; then echo "FAIL: 복구본 감사 로그 트리거 없음"; exit 1; else echo "복구본 감사 로그 수정 금지 트리거: 유지"; fi
rm -rf "$OUT"
