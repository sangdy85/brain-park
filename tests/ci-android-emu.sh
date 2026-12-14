#!/usr/bin/env bash
# 14차 CI: 에뮬레이터에서 APK 설치·실행·플레이. 사용: bash tests/ci-android-emu.sh <full|smoke> <out>
set -u
MODE=$1; OUT=$2; A=out/android; mkdir -p "$OUT"; RC=0
log(){ echo "== $*"; }
adb wait-for-device
# 끊김 진단: 20초마다 기기 상태·에뮬레이터 프로세스·메모리, 그리고 로그캣 전체를 파일로
( while true; do echo "$(date -u +%H:%M:%S) state=$(timeout 10 adb get-state 2>&1 | tr -d "\n") emu=$(pgrep -fc 'qemu-system|emulator' ) mem=$(free -m | awk '/Mem:/{print $7}')MB load=$(cut -d' ' -f1 /proc/loadavg)"; if ! timeout 10 adb get-state 2>/dev/null | grep -q device; then echo "  → adb reconnect offline"; timeout 15 adb reconnect offline; fi; sleep 20; done ) > "$OUT/watch.txt" 2>&1 & WPID=$!
( adb logcat -v time > "$OUT/logcat-all.txt" 2>&1 ) & LPID=$!
trap 'kill $WPID $LPID 2>/dev/null; echo "--- watch (끝 15줄)"; tail -15 "$OUT/watch.txt"; echo "--- logcat 끝 60줄 (오류·종료)"; grep -iE "FATAL|ANR|lowmemory|lmkd|Killing|died|watchdog|crash|chromium.*error" "$OUT/logcat-all.txt" | tail -60' EXIT
{ echo "sdk=$(adb shell getprop ro.build.version.sdk) release=$(adb shell getprop ro.build.version.release) abi=$(adb shell getprop ro.product.cpu.abi)"; adb shell dumpsys webviewupdate | grep -iE "Current WebView package|versionName" | head -3; for w in com.google.android.webview com.android.webview com.android.chrome; do echo "$w $(adb shell dumpsys package $w | grep -m1 versionName)"; done; } | tee "$OUT/device.txt"
log "검사용 Debug APK 설치"; T0=$(date +%s%N); adb install -r "$A/BrainPark-RPG2-1.0.0-testhooks-debug.apk" | tee "$OUT/install-testhooks.txt"; echo "installMs=$(( ($(date +%s%N)-T0)/1000000 ))" >> "$OUT/install-testhooks.txt"
WVMAJ=$(adb shell dumpsys package com.google.android.webview | grep -m1 versionName | sed -E 's/.*versionName=([0-9]+).*/\1/' | tr -d '\r')
[ -n "$WVMAJ" ] || WVMAJ=$(adb shell dumpsys package com.android.webview | grep -m1 versionName | sed -E 's/.*versionName=([0-9]+).*/\1/' | tr -d '\r')
echo "webviewMajor=$WVMAJ" | tee -a "$OUT/device.txt"
if [ -n "$WVMAJ" ] && [ "$WVMAJ" -lt 60 ]; then
  log "시스템 WebView $WVMAJ < 60 (Capacitor 최소) — 게임 실행 불가 예상, 실행·오류 화면·충돌만 확인"; MODE=oldwebview
  timeout 20 adb logcat -c; timeout 90 adb shell am start -W -n com.brainpark.kingdom.debug/com.brainpark.rpg2.MainActivity > "$OUT/start-oldwebview.txt"; sleep 8
  timeout 30 adb exec-out screencap -p > "$OUT/screen-oldwebview.png"; adb logcat -d | grep -iE "Capacitor|WebView is not supported|FATAL" | tail -20 >> "$OUT/start-oldwebview.txt"
  echo "pid=$(adb shell pidof com.brainpark.kingdom.debug | tr -d '\r')" >> "$OUT/start-oldwebview.txt"
fi
if [ "$MODE" = full ]; then
  timeout 140m node tests/rpg2-app-android-play.js all --out "$OUT" --seed "${SEED:-7}" --minutes 30 || RC=1
  log "업데이트(versionCode 1→2) 뒤 저장 유지"; timeout 15m node tests/rpg2-app-android-update.js "$A/BrainPark-RPG2-1.0.0-testhooks-debug-vc2.apk" --out "$OUT" || RC=1
elif [ "$MODE" = smoke ]; then
  timeout 12m node tests/rpg2-app-android-play.js sword --out "$OUT" --seed "${SEED:-7}" --minutes 4 --smoke || RC=1
fi
check_pkg(){ # $1 apk  $2 package  $3 name
  timeout 180 adb install -r "$1" > "$OUT/install-$3.txt" 2>&1 || { echo "install failed: $3"; cat "$OUT/install-$3.txt"; RC=1; return; }
  timeout 20 adb logcat -c; timeout 90 adb shell am start -W -n "$2/com.brainpark.rpg2.MainActivity" > "$OUT/start-$3.txt"; sleep 10
  PID=$(timeout 30 adb shell pidof "$2" | tr -d '\r'); echo "pid=$PID" >> "$OUT/start-$3.txt"
  [ -n "$PID" ] || { echo "not running: $3"; RC=1; }
  SOCK=$(timeout 30 adb shell cat /proc/net/unix | tr -d '\r' | grep -cE "@webview_devtools_remote_${PID}$" || true); echo "devtoolsSocket=$SOCK" >> "$OUT/start-$3.txt"; timeout 30 adb shell cat /proc/net/unix | grep devtools_remote >> "$OUT/start-$3.txt" || true
  timeout 60 adb shell dumpsys package "$2" | grep -iE "permission|versionName|versionCode|targetSdk|minSdk|flags=" > "$OUT/dumpsys-$3.txt" || true
  timeout 30 adb exec-out screencap -p > "$OUT/screen-$3.png"
  timeout 60 adb logcat -d -b crash > "$OUT/crash-$3.txt"; if grep -q "FATAL" "$OUT/crash-$3.txt"; then echo "crash: $3"; RC=1; fi
  timeout 30 adb shell am force-stop "$2"
}
log "내부 Release APK (버리는 시험 키 서명)"; check_pkg "$A/BrainPark-RPG2-1.0.0-internal-release.apk" com.brainpark.kingdom release
# Chromium WebView 는 OS 가 디버그 빌드(ro.debuggable=1, 에뮬레이터 google_apis 이미지)면 모든 앱의 디버깅 소켓을 연다.
#   그런 OS 에서는 소켓이 있어도 앱 설정 탓이 아니므로 판정하지 않고 기록만 남긴다 (14차 API 36: 다른 앱 WebView 소켓도 함께 열려 있었음).
ROD=$(timeout 20 adb shell getprop ro.debuggable | tr -d '\r'); echo "ro.debuggable=$ROD" >> "$OUT/start-release.txt"
if grep -q "devtoolsSocket=[1-9]" "$OUT/start-release.txt"; then
  if [ "$ROD" = 1 ]; then echo "release WebView 디버깅 소켓 있음 — OS 가 디버그 빌드(ro.debuggable=1)라 판정 불가 (미검증)"; else echo "release WebView debugging is ON"; RC=1; fi
else echo "release WebView 디버깅 소켓 없음 (ro.debuggable=$ROD)"; fi
log "출시 모의 Debug APK"; adb uninstall com.brainpark.kingdom.debug > /dev/null 2>&1; check_pkg "$A/BrainPark-RPG2-1.0.0-debug.apk" com.brainpark.kingdom.debug debug
for f in "$OUT"/*.txt "$OUT"/*.json; do [ -f "$f" ] || continue; case "$f" in *logcat-all*|*watch*) continue;; esac; [ -f "$f" ] || continue; echo "::group::$(basename "$f")"; head -c 20000 "$f"; echo; echo "::endgroup::"; done
timeout 60 adb logcat -d | grep -iE "Capacitor|chromium|WebView|AndroidRuntime" | tail -60
timeout 20 adb devices; log "결과 rc=$RC"; exit $RC
