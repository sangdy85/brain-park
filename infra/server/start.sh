#!/usr/bin/env bash
# Brain Park 시험 서버 켜기/다시 켜기 (sudo 없음): 개발용 DB → 마이그레이션 → 앱. 이미 켜져 있으면 앱만 다시 켠다.
#   ~/brainpark/start.sh          켜기 (다시 켜기)
#   ~/brainpark/start.sh stop     끄기
set -uo pipefail
BASE="$HOME/brainpark"
export PATH="$BASE/node/bin:$PATH"
cd "$BASE/repo/server" || exit 1
LOG="$BASE/logs"
mkdir -p "$LOG"

stop_pid() { [ -f "$1" ] && kill "$(cat "$1")" 2>/dev/null; rm -f "$1"; }
if [ "${1:-}" = "stop" ]; then
  stop_pid "$LOG/app.pid"; sleep 1; stop_pid "$LOG/db.pid"; echo "껐습니다"; exit 0
fi

db_up() { node -e "const u=new URL(require('fs').readFileSync('.env','utf8').match(/^DATABASE_URL=(.*)$/m)[1]);require('net').connect(+u.port,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"; }
if ! db_up; then
  nohup npm run -s db:local >> "$LOG/db.log" 2>&1 &
  echo $! > "$LOG/db.pid"
  for i in $(seq 1 60); do db_up && break; sleep 1; done
  db_up || { echo "DB 가 켜지지 않음 (logs/db.log)"; exit 1; }
fi
npx prisma migrate deploy >> "$LOG/migrate.log" 2>&1 || { echo "마이그레이션 실패 (logs/migrate.log)"; exit 1; }

stop_pid "$LOG/app.pid"
nohup npm start >> "$LOG/app.log" 2>&1 &
echo $! > "$LOG/app.pid"
port=$(grep -m1 '^PORT=' .env | cut -d= -f2)
for i in $(seq 1 30); do curl -fsS "http://127.0.0.1:$port/api/v1/health" >/dev/null 2>&1 && { echo "켜짐: 127.0.0.1:$port"; exit 0; }; sleep 1; done
echo "앱이 응답하지 않음 (logs/app.log)"; exit 1
