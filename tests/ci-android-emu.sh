#!/usr/bin/env bash
# 14차 CI: 에뮬레이터에서 APK 설치·실행·플레이. 사용: bash tests/ci-android-emu.sh <full|smoke> <out>
set -u
MODE=$1; OUT=$2; A=out/android; mkdir -p "$OUT"; RC=0
log(){ echo "== $*"; }
adb wait-for-device
{ echo "sdk=$(adb shell getprop ro.build.version.sdk) release=$(adb shell getprop ro.build.version.release) abi=$(adb shell getprop ro.product.cpu.abi)"; adb shell dumpsys webviewupdate | grep -iE "Current WebView package|versionName" | head -3; for w in com.google.android.webview com.android.webview com.android.chrome; do echo "$w $(adb shell dumpsys package $w | grep -m1 versionName)"; done; } | tee "$OUT/device.txt"
log "검사용 Debug APK 설치"; T0=$(date +%s%N); adb install -r "$A/BrainPark-RPG2-1.0.0-testhooks-debug.apk" | tee "$OUT/install-testhooks.txt"; echo "installMs=$(( ($(date +%s%N)-T0)/1000000 ))" >> "$OUT/install-testhooks.txt"
if [ "$MODE" = full ]; then
  node tests/rpg2-app-android-play.js all --out "$OUT" --seed "${SEED:-7}" --minutes 30 || RC=1
  log "업데이트(versionCode 1→2) 뒤 저장 유지"; node tests/rpg2-app-android-update.js "$A/BrainPark-RPG2-1.0.0-testhooks-debug-vc2.apk" --out "$OUT" || RC=1
else
  node tests/rpg2-app-android-play.js sword --out "$OUT" --seed "${SEED:-7}" --minutes 4 --smoke || RC=1
fi
check_pkg(){ # $1 apk  $2 package  $3 name
  adb install -r "$1" > "$OUT/install-$3.txt" 2>&1 || { echo "install failed: $3"; cat "$OUT/install-$3.txt"; RC=1; return; }
  adb logcat -c; adb shell am start -W -n "$2/com.brainpark.rpg2.MainActivity" > "$OUT/start-$3.txt"; sleep 10
  PID=$(adb shell pidof "$2" | tr -d '\r'); echo "pid=$PID" >> "$OUT/start-$3.txt"
  [ -n "$PID" ] || { echo "not running: $3"; RC=1; }
  SOCK=$(adb shell cat /proc/net/unix | grep -c "webview_devtools_remote_$PID" || true); echo "devtoolsSocket=$SOCK" >> "$OUT/start-$3.txt"
  adb shell dumpsys package "$2" | grep -iE "permission|versionName|versionCode|targetSdk|minSdk|flags=" > "$OUT/dumpsys-$3.txt" || true
  adb exec-out screencap -p > "$OUT/screen-$3.png"
  adb logcat -d -b crash > "$OUT/crash-$3.txt"; if grep -q "FATAL" "$OUT/crash-$3.txt"; then echo "crash: $3"; RC=1; fi
  adb shell am force-stop "$2"
}
log "내부 Release APK (버리는 시험 키 서명)"; check_pkg "$A/BrainPark-RPG2-1.0.0-internal-release.apk" com.brainpark.rpg2 release
if grep -q "devtoolsSocket=[1-9]" "$OUT/start-release.txt"; then echo "release WebView debugging is ON"; RC=1; fi
log "출시 모의 Debug APK"; adb uninstall com.brainpark.rpg2.debug > /dev/null 2>&1; check_pkg "$A/BrainPark-RPG2-1.0.0-debug.apk" com.brainpark.rpg2.debug debug
for f in "$OUT"/*.txt "$OUT"/*.json; do [ -f "$f" ] || continue; echo "::group::$(basename "$f")"; head -c 20000 "$f"; echo; echo "::endgroup::"; done
adb logcat -d | grep -iE "Capacitor|chromium|WebView|AndroidRuntime" | tail -60
log "결과 rc=$RC"; exit $RC
