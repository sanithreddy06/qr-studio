#!/usr/bin/env bash
# Installs the APK on the CI emulator, checks it loads the live site, saves an
# export to Downloads, and screenshots the layout at phone, foldable and tablet sizes.
# Usage: emulator-smoke.sh <apk> <output-dir>
set -uo pipefail
APK="$1"; OUT="$2"; mkdir -p "$OUT"
PKG=in.saisanith.qrstudio
UI="python3 $(dirname "$0")/ui.py"
LOG="$OUT/smoke.log"; : > "$LOG"
pass=0; fail=0
ok()   { echo "PASS  $*" | tee -a "$LOG"; pass=$((pass+1)); }
bad()  { echo "FAIL  $*" | tee -a "$LOG"; fail=$((fail+1)); }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; echo "shot  $1" >> "$LOG"; }

adb wait-for-device
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb install -r "$APK" && ok "APK installs" || bad "APK installs"
adb shell dumpsys webviewupdate | grep -m1 "Current WebView package" | tee -a "$LOG"

adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity" | tee -a "$LOG"
sleep 20
shot 01-phone-home
adb shell uiautomator dump /sdcard/ui.xml >/dev/null
if adb shell cat /sdcard/ui.xml | grep -qiE "Download PNG|QR code generator|Website"; then
  ok "Live site loaded inside the app"
else
  bad "Live site loaded inside the app"
fi

# Export: enter a URL and press Download PNG, then look for the file in Downloads.
adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
sleep 3
$UI type "Website URL|example|https" "https://example.com/android-smoke-test" | tee -a "$LOG"
sleep 2
shot 02-phone-studio
$UI tap "^Download PNG" | tee -a "$LOG"
sleep 6
shot 03-phone-after-download
if adb shell ls "/sdcard/Download/QR\ Studio/" 2>/dev/null | tee -a "$LOG" | grep -qi "\.png"; then
  ok "Download PNG saved to Downloads/QR Studio"
else
  bad "Download PNG saved to Downloads/QR Studio"
fi

# Layout at other screen shapes. The activity handles size changes itself, so the page reflows in place.
adb shell input keyevent KEYCODE_MOVE_HOME
size() { adb shell wm size "$1"; adb shell wm density "$2"; sleep 6; }
size 904x2316 420;  shot 04-foldable-cover        # Galaxy Z Fold cover screen (~344dp)
size 1812x2176 420; shot 05-foldable-unfolded     # inner screen, portrait (~690dp)
size 2176x1812 420; shot 06-foldable-unfolded-landscape
size 1600x2560 320; shot 07-tablet-portrait       # 10" tablet (800dp)
size 2560x1600 320; shot 08-tablet-landscape      # 1280dp
size 720x1280 320;  shot 09-small-phone           # 360dp
adb shell wm size reset; adb shell wm density reset; sleep 4

# The app must survive all of that without crashing or reloading into an error.
if adb shell pidof "$PKG" >/dev/null; then ok "App still running after resizes"; else bad "App still running after resizes"; fi
adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime: Process: $PKG" -A20 > "$OUT/crash.txt" || true
if [ -s "$OUT/crash.txt" ]; then bad "No crashes in logcat"; else ok "No crashes in logcat"; rm -f "$OUT/crash.txt"; fi
adb logcat -d -s Capacitor Capacitor/Console chromium > "$OUT/logcat-capacitor.txt" || true

# Offline screen.
adb shell svc wifi disable; adb shell svc data disable; sleep 3
adb shell am force-stop "$PKG"; adb shell am start -W -n "$PKG/.MainActivity" >/dev/null; sleep 8
shot 10-offline
if adb shell uiautomator dump /sdcard/ui.xml >/dev/null && adb shell cat /sdcard/ui.xml | grep -qi "offline"; then ok "Offline screen shows"; else bad "Offline screen shows"; fi
adb shell svc wifi enable; adb shell svc data enable

echo "RESULT $pass passed, $fail failed" | tee -a "$LOG"
[ "$fail" -eq 0 ]
