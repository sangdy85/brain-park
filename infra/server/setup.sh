#!/usr/bin/env bash
# Brain Park 시험 서버 설치 (sudo 없이, 사용자 계정 안에서만). 같은 서버의 다른 서비스(볼링 등)는 건드리지 않는다.
#   bash setup.sh            처음 설치 또는 다시 실행(이미 된 단계는 건너뜀)
# 만드는 것: ~/brainpark/{node, repo, logs}, crontab 의 @reboot 한 줄 (이 서버가 다시 켜질 때 자동 시작)
# 쓰는 포트: 127.0.0.1:3100 (앱), 127.0.0.1:55433 (DB). 바깥에는 nginx 를 통해서만 열린다 (sudo-steps.sh).
set -euo pipefail

BASE="$HOME/brainpark"
BRANCH="${BRANCH:-game/unified-20261218}"
REPO_SSH="git@github.com:sangdy85/brain-park.git"
NODE_VER="v22.24.0"
APP_PORT="${APP_PORT:-3100}"
DB_PORT="${DB_PORT:-55433}"
HOSTNAME_PUBLIC="${HOSTNAME_PUBLIC:-brainpark.bowlingmanager.co.kr}"
GH_KEY="$HOME/.ssh/brainpark_github"

mkdir -p "$BASE/logs"
cd "$BASE"

# 1) 깃허브 읽기 전용 키 (저장소 Deploy key 로 등록해야 clone 가능)
if [ ! -f "$GH_KEY" ]; then
  ssh-keygen -t ed25519 -f "$GH_KEY" -C "brainpark-server-readonly" -N "" >/dev/null
  echo "깃허브 Deploy key 로 등록할 공개키:"; cat "$GH_KEY.pub"; echo "등록 뒤 다시 실행하세요."; exit 10
fi
export GIT_SSH_COMMAND="ssh -i $GH_KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"

# 2) Node 22 (이 폴더에만, 공식 배포 + SHA256 확인)
if [ ! -x "$BASE/node/bin/node" ]; then
  f="node-$NODE_VER-linux-x64.tar.xz"
  curl -fsSLO "https://nodejs.org/dist/$NODE_VER/$f"
  curl -fsSL "https://nodejs.org/dist/$NODE_VER/SHASUMS256.txt" | grep " $f\$" | sha256sum -c -
  mkdir -p node && tar -xJf "$f" -C node --strip-components=1 && rm -f "$f"
fi
export PATH="$BASE/node/bin:$PATH"
node -v

# 3) 코드 받기 / 최신으로
if [ ! -d repo/.git ]; then
  git clone --branch "$BRANCH" --single-branch --depth 1 "$REPO_SSH" repo
else
  git -C repo fetch --depth 1 origin "$BRANCH" && git -C repo checkout -q -B "$BRANCH" FETCH_HEAD
fi

# 4) 의존성
(cd repo/packages/shared-contracts && npm ci --no-audit --no-fund)
(cd repo/server && npm ci --no-audit --no-fund)

# 5) .env (없을 때만 만든다. 비밀값은 이 서버에서 새로 만들고 화면에 출력하지 않는다)
ENVF="repo/server/.env"
if [ ! -f "$ENVF" ]; then
  umask 077
  pw="$(openssl rand -hex 16)"
  cat > "$ENVF" <<EOF
NODE_ENV=production
APP_ENV=STAGING
PORT=$APP_PORT
HOST=127.0.0.1
DATABASE_URL=postgresql://brainpark:$pw@127.0.0.1:$DB_PORT/brainpark_staging
TOKEN_HASH_SECRET=$(openssl rand -hex 32)
CSRF_SECRET=$(openssl rand -hex 32)
IP_HASH_SECRET=$(openssl rand -hex 32)
MFA_ENCRYPTION_KEY=$(openssl rand -hex 32)
CORS_ORIGINS=http://$HOSTNAME_PUBLIC
APP_BASE_URL=http://$HOSTNAME_PUBLIC
COOKIE_SECURE=false
TRUST_PROXY=true
ADMIN_BOOTSTRAP_ENABLED=false
EMAIL_PROVIDER=none
PARENT_CONSENT_PROVIDER=mock
GUARDIAN_CONSENT_MODE=deferred
GAME_STATIC_DIR=../game-v3
GAME_START=/proto/index.html?theme=c&story=all
LOG_LEVEL=info
EOF
  echo ".env 를 만들었습니다 (권한 600, 비밀값은 출력하지 않음)"
fi

# 6) 시작 스크립트 + 재부팅 자동 시작
cp repo/infra/server/start.sh "$BASE/start.sh" && chmod +x "$BASE/start.sh"
line="@reboot $BASE/start.sh >> $BASE/logs/boot.log 2>&1"
( crontab -l 2>/dev/null | grep -vF "$BASE/start.sh" ; echo "$line" ) | crontab -
"$BASE/start.sh"
