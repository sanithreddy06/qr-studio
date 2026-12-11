# QR Studio for Android

The Android app is a [Capacitor](https://capacitorjs.com) shell around the live site,
https://qr.saisanith.in. Every feature (studio, templates, bulk, dynamic QR, history)
is the web app itself, so the app is always current and needs no rebuild when the site changes.

What the app adds natively (`android/app/src/main/java/in/saisanith/qrstudio/`):

| Web behaviour | In the app |
|---|---|
| `<a download>` exports (PNG, SVG, PDF, ZIP) | Saved to **Downloads/QR Studio** (MediaStore, no permission on Android 10+) |
| `navigator.clipboard.write` image / `writeText` | Android clipboard |
| `navigator.share` | Android share sheet, files included |
| Back button | Goes back through the site, then leaves the app |
| No connection | Offline screen (`www/offline.html`) that reconnects by itself |

The web page reaches these through `android/app/src/main/res/raw/native_shim.js`, injected
only into qr.saisanith.in pages inside the app. Other links open in the browser.

Phones, tablets and foldables: the activity handles rotate, fold/unfold, split screen and
window resizing itself (`configChanges` in the manifest), so the page reflows instead of
reloading. Safe areas come from the site's `viewport-fit=cover` CSS.

## Build

CI does this on every push that touches `mobile/` (`.github/workflows/android.yml`): builds the
APK and AAB, runs them on an emulator at phone, foldable and tablet sizes, and publishes a GitHub
release (`android-latest` from the default branch, `android-preview` from other branches).

Locally (Node 24, JDK 21, Android SDK 37):

```bash
cd mobile
npm ci
npm run build:release   # android/app/build/outputs/apk/release/app-release.apk
npm run assets          # regenerate icons and splash from ../public/brand/mark.svg
```

## Signing

Release builds use the key from the `QR_KEYSTORE_BASE64`, `QR_KEYSTORE_PASSWORD`, `QR_KEY_ALIAS`
and `QR_KEY_PASSWORD` repository secrets. Without them they are signed with the committed,
public preview key (`android/app/debug.keystore`), which is fine for sideloading but not for a store.
