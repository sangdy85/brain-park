@echo off
rem Brain Park 온라인(로그인 + 서버 저장)으로 v3 게임 열기: 개발용 DB 켜기 → DB 구조 맞추기 → 서버 시작
rem 먼저 .env 에 GAME_STATIC_DIR (게임 app 폴더) 를 적어 두어야 한다. 끄려면 두 창에서 Ctrl+C.
chcp 65001 >nul
cd /d "%~dp0"
start "BrainPark DB" cmd /k npm run db:local
timeout /t 10 >nul
call npx prisma migrate deploy
echo 브라우저에서 http://127.0.0.1:4000/ 을 여세요
npm start
