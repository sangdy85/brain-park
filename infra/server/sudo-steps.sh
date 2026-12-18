#!/usr/bin/env bash
# 관리자(sudo) 권한이 필요한 단계만 모은 것: nginx 에 Brain Park 사이트 파일 하나를 더한다.
# 볼링 사이트 파일은 건드리지 않는다. 설정 검사(nginx -t)가 실패하면 새 파일을 빼고 멈춘다.
#   sudo bash ~/brainpark/repo/infra/server/sudo-steps.sh
set -euo pipefail
SRC="$(dirname "$0")/brainpark.nginx.conf"
DST=/etc/nginx/sites-available/brainpark
LNK=/etc/nginx/sites-enabled/brainpark
install -m 644 "$SRC" "$DST"
ln -sf "$DST" "$LNK"
if nginx -t; then
  systemctl reload nginx
  echo "적용됨: brainpark 사이트 (nginx 다시 읽기)"
else
  rm -f "$LNK"
  echo "nginx 설정 검사 실패 → brainpark 사이트를 빼고 원래대로 두었습니다" >&2
  exit 1
fi
# 되돌리기: sudo rm /etc/nginx/sites-enabled/brainpark && sudo systemctl reload nginx
