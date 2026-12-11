#!/usr/bin/env bash
# Emulator smoke test for the QR Studio Android app (run by .github/workflows/android.yml).
#  1. Release APK: installs, launches, loads the live site.
#  2. Debug APK (same code, WebView debugging on): drives the page over DevTools to check the
#     native bridge, saves a PNG export to Downloads, and checks every screen shape
#     (folded, unfolded, tablet, small phone) for sideways overflow, with screenshots.
#  3. Offline screen.
# Usage: emulator-smoke.sh <dist-dir> <output-dir>
set -uo pipefail
DIST="$1"; OUT="$2"; mkdir -p "$OUT"
PKG=in.saisanith.qrstudio
HERE="$(cd "$(dirname "$0")" && pwd)"
LOG="$OUT/smoke.log"; : > "$LOG"
pass=0; fail=0
ok()   { echo "PASS  $*" | tee -a "$LOG"; pass=$((pass+1)); }
bad()  { echo "FAIL  $*" | tee -a "$LOG"; fail=$((fail+1)); }
note() { echo "      $*" | tee -a "$LOG"; }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
launch() { adb shell am force-stop "$PKG"; adb shell am start -W -n "$PKG/.MainActivity" > /dev/null; }
js() { node "$HERE/cdp.mjs" 9222 "$1"; }
wait_for() { # wait_for <seconds> <js expression that returns true>
  for _ in $(seq 1 "$1"); do [ "$(js "$2" 2>/dev/null)" = "true" ] && return 0; sleep 1; done; return 1
}
devtools() {
  local pid sock
  pid=$(adb shell pidof "$PKG" | tr -d '\r')
  sock=$(adb shell cat /proc/net/unix | grep -o "webview_devtools_remote_$pid" | head -1)
  adb forward --remove-all; adb forward tcp:9222 "localabstract:$sock" > /dev/null
}

adb wait-for-device
adb shell dumpsys webviewupdate | grep -m1 "Current WebView package" | sed 's/^ */      /' | tee -a "$LOG"

# ---- 1. Release APK ----------------------------------------------------
adb install -r "$DIST/qr-studio.apk" > /dev/null && ok "Release APK installs" || bad "Release APK installs"
launch; sleep 15
shot 01-phone-home
if adb shell pidof "$PKG" > /dev/null; then ok "Release app launches and stays running"; else bad "Release app launches"; fi

# ---- 2. Debug APK, driven over DevTools ----------------------------------
adb install -r -d "$DIST/qr-studio-debug.apk" > /dev/null && ok "Debug APK installs over release (same key)" || bad "Debug APK installs"
launch; sleep 8; devtools
if wait_for 30 "location.host === 'qr.saisanith.in' && document.readyState === 'complete'"; then ok "Live site loads in the app"; else bad "Live site loads in the app"; fi
if wait_for 10 "!!(window.__qrStudioNative && window.Capacitor && window.Capacitor.Plugins.QRNative)"; then ok "Native bridge + shim present"; else bad "Native bridge + shim present"; fi
note "user agent: $(js 'navigator.userAgent' 2>/dev/null)"

# Record what reaches the native side, to explain any failure below.
js "(() => { const p = Capacitor.Plugins.QRNative, orig = p.saveFile; window.__saves = [];
  p.saveFile = (o) => { const e = { name: o.filename, mime: o.mimeType, bytes: (o.data || '').length };
    window.__saves.push(e); return orig(o).then(r => (e.ok = r, r), err => { e.err = String(err && err.message || err); throw err; }); };
  window.__errors = []; addEventListener('error', ev => __errors.push(String(ev.message)));
  addEventListener('unhandledrejection', ev => __errors.push(String(ev.reason))); return true; })()" > /dev/null

# Fill the website field and press "Download PNG".
js "(() => { const i = [...document.querySelectorAll('input')].find(e => /example\\.com/.test(e.placeholder));
  if (!i) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'https://example.com/android-smoke');
  i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()" > /dev/null
sleep 2
if wait_for 20 "(() => { const b = [...document.querySelectorAll('button')].find(b => /^Download PNG/.test(b.textContent.trim())); return !!b && !b.disabled; })()"; then
  js "(() => { const b = [...document.querySelectorAll('button')].find(b => /^Download PNG/.test(b.textContent.trim()) && b.offsetParent); b.scrollIntoView({ block: 'center' }); b.click(); return true; })()" > /dev/null
  # Rendering a 2048px PNG on the emulator's software GPU can take a while.
  wait_for 60 "window.__saves.length > 0 && ('ok' in window.__saves[0] || 'err' in window.__saves[0])" || true
  shot 02-phone-download-toast; sleep 2
  files=$(adb shell ls "/sdcard/Download/QR\ Studio/" 2>/dev/null | tr -d '\r')
  note "Downloads/QR Studio: $files"
  note "buttons: $(js "[...document.querySelectorAll('button')].filter(b => /download|prepar|copy/i.test(b.textContent)).map(b => ({ t: b.textContent.trim(), disabled: b.disabled, visible: !!b.offsetParent })).map(JSON.stringify).join(' ')")"
  note "native saves: $(js 'JSON.stringify(window.__saves)')  errors: $(js 'JSON.stringify(window.__errors)')"
  note "toasts: $(js "[...document.querySelectorAll('[data-sonner-toast]')].map(t => t.innerText.replace(/\\s+/g, ' ')).join(' | ')")"
  if echo "$files" | grep -qi "\.png"; then ok "Download PNG saves to Downloads/QR Studio"; else bad "Download PNG saves to Downloads/QR Studio"; fi
else
  bad "Download PNG button ready"
fi

# Copy image goes to the Android clipboard (no error toast).
js "(() => { const b = document.querySelector('button[aria-label=\"Copy image to clipboard\"]'); if (b) b.click(); return !!b; })()" > /dev/null
sleep 3
if [ "$(js "!/doesn't allow copying/.test(document.body.innerText)")" = "true" ]; then ok "Copy image works"; else bad "Copy image works"; fi
js "window.scrollTo(0, 0)" > /dev/null

# Screen shapes. The activity handles size changes itself, so the page reflows without reloading.
check_size() { # name WxH density
  adb shell wm size "$2"; adb shell wm density "$3"; sleep 5
  shot "$1"
  local r; r=$(js "JSON.stringify({ w: innerWidth, sw: document.documentElement.scrollWidth })" 2>/dev/null | tr -d '\\"')
  if js "document.documentElement.scrollWidth <= innerWidth + 1" 2>/dev/null | grep -q true; then ok "No sideways scroll: $1 ($r)"; else bad "No sideways scroll: $1 ($r)"; fi
}
for page in "/" "/bulk-qr-code-generator" "/dynamic"; do
  js "location.pathname === '$page' || (location.href = '$page'), true" > /dev/null; sleep 6; devtools
  tag=$(echo "$page" | tr -c 'a-z\n' '-' | sed 's/^-*//;s/-*$//'); tag=${tag:-home}
  js "window.__sameDocument = true" > /dev/null
  check_size "fold-cover-$tag"        904x2316  420   # Galaxy Z Fold cover (~344dp)
  check_size "fold-open-$tag"         1812x2176 420   # Fold inner, portrait (~690dp)
  check_size "fold-open-land-$tag"    2176x1812 420
  check_size "tablet-port-$tag"       1600x2560 320   # 10" tablet (800dp)
  check_size "tablet-land-$tag"       2560x1600 320   # 1280dp
  check_size "small-phone-$tag"       720x1280  320   # 360dp
  adb shell wm size reset; adb shell wm density reset; sleep 3
  if [ "$(js 'window.__sameDocument === true' 2>/dev/null)" = "true" ]; then ok "Resizing kept the page (no reload): $page"; else bad "Resizing reloaded the page: $page"; fi
done
if adb shell pidof "$PKG" > /dev/null; then ok "App still running after all resizes"; else bad "App still running after all resizes"; fi

adb logcat -d | grep -E "FATAL EXCEPTION" -A20 > "$OUT/crash.txt" || true
if [ -s "$OUT/crash.txt" ]; then bad "No crashes in logcat"; else ok "No crashes in logcat"; rm -f "$OUT/crash.txt"; fi

# ---- 3. Offline ----------------------------------------------------------
adb shell svc wifi disable; adb shell svc data disable; sleep 3
launch; sleep 8; devtools
shot 10-offline
if wait_for 10 "/offline/i.test(document.body.innerText)"; then ok "Offline screen shows"; else bad "Offline screen shows"; fi
adb shell svc wifi enable; adb shell svc data enable
sleep 5; adb shell ping -c 1 -W 5 8.8.8.8 > /dev/null && note "emulator network back" || note "emulator network still down"
for _ in $(seq 1 12); do
  devtools
  if [ "$(js "location.pathname !== '/offline.html' && document.readyState === 'complete'" 2>/dev/null)" = "true" ]; then break; fi
  sleep 5
done
note "now at: $(js 'location.href' 2>/dev/null)  probe: $(js "fetch('/robots.txt', { cache: 'no-store' }).then(r => r.status, e => String(e))" 2>/dev/null)"
if [ "$(js "location.host === 'qr.saisanith.in' && location.pathname !== '/offline.html'" 2>/dev/null)" = "true" ]; then ok "Reconnects by itself when back online"; else bad "Reconnects by itself when back online"; fi

echo "RESULT $pass passed, $fail failed" | tee -a "$LOG"
[ "$fail" -eq 0 ]
