import type { CapacitorConfig } from "@capacitor/cli";

/**
 * QR Studio for Android.
 *
 * The app loads the live site so every feature (studio, bulk, dynamic QR,
 * history) stays identical to the web and updates without a new APK.
 * Native pieces live in android/app/src/main: saving files to Downloads,
 * copying images, the share sheet and the offline screen.
 */
const config: CapacitorConfig = {
  appId: "in.saisanith.qrstudio",
  appName: "QR Studio",
  webDir: "www",
  // Lets the site (and /stats) tell app traffic apart from browsers.
  appendUserAgent: "QRStudioAndroid/1.0",
  backgroundColor: "#faf9f7",
  server: {
    url: "https://qr.saisanith.in",
    // Shown when the site can't be reached (offline, DNS, server error).
    errorPath: "offline.html",
    // Only the app's own origin stays inside the app; other links open in the browser.
    allowNavigation: [],
  },
  android: {
    // Chrome 89+ WebView: everything the web app uses (container queries need 105+).
    minWebViewVersion: 105,
    // Left unset on purpose: Capacitor enables WebView debugging only in debug
    // builds (used by the CI emulator test), never in the release APK.
  },
  plugins: {
    SystemBars: {
      // The site already pads itself with env(safe-area-inset-*) under viewport-fit=cover.
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
    },
  },
};

export default config;
