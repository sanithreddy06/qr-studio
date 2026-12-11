/*
 * QR Studio Android shim. Injected into qr.saisanith.in pages by MainActivity.
 *
 * The web app saves exports with <a download href="blob:...">, copies images
 * with navigator.clipboard.write and could share with navigator.share. Android's
 * WebView supports none of these reliably, so each is routed to the QRNative
 * plugin (QRNativePlugin.java). In a normal browser this file is never loaded.
 */
(function () {
  "use strict";
  if (window.__qrStudioNative) return;
  window.__qrStudioNative = true;

  function plugin() {
    var cap = window.Capacitor;
    return cap && cap.Plugins && cap.Plugins.QRNative ? cap.Plugins.QRNative : null;
  }

  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var s = String(reader.result);
        resolve(s.slice(s.indexOf(",") + 1));
      };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(blob);
    });
  }

  // ---- Downloads -------------------------------------------------------
  function isFileLink(a) {
    return !!(a && a.hasAttribute && a.hasAttribute("download") && /^(blob|data):/i.test(a.href || ""));
  }

  function saveLink(a) {
    var href = a.href;
    var name = a.getAttribute("download") || "qr-code";
    return fetch(href)
      .then(function (r) { return r.blob(); })
      .then(function (blob) {
        return toBase64(blob).then(function (data) {
          return plugin().saveFile({ data: data, filename: name, mimeType: blob.type || "" });
        });
      })
      .catch(function (err) { console.error("[QRStudio] save failed", err); });
  }

  var nativeClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (isFileLink(this) && plugin()) {
      saveLink(this);
      return;
    }
    return nativeClick.apply(this, arguments);
  };

  document.addEventListener(
    "click",
    function (event) {
      var target = event.target;
      var a = target && target.closest ? target.closest("a[download]") : null;
      if (isFileLink(a) && plugin()) {
        event.preventDefault();
        saveLink(a);
      }
    },
    true
  );

  // ---- Clipboard -------------------------------------------------------
  var clip = navigator.clipboard;
  if (clip) {
    var nativeWrite = clip.write ? clip.write.bind(clip) : null;
    var nativeWriteText = clip.writeText ? clip.writeText.bind(clip) : null;

    clip.write = function (items) {
      var p = plugin();
      if (!p) return nativeWrite ? nativeWrite(items) : Promise.reject(new Error("Clipboard unavailable"));
      var list = Array.prototype.slice.call(items || []);
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        var image = (item.types || []).filter(function (t) { return t.indexOf("image/") === 0; })[0];
        if (image) {
          return item.getType(image).then(toBase64).then(function (data) {
            return p.copyImage({ data: data, mimeType: image });
          });
        }
        if ((item.types || []).indexOf("text/plain") !== -1) {
          return item.getType("text/plain").then(function (b) { return b.text(); }).then(function (text) {
            return p.copyText({ text: text });
          });
        }
      }
      return nativeWrite ? nativeWrite(items) : Promise.resolve();
    };

    clip.writeText = function (text) {
      var p = plugin();
      if (p) return p.copyText({ text: String(text) });
      return nativeWriteText ? nativeWriteText(text) : Promise.reject(new Error("Clipboard unavailable"));
    };
  }

  // ---- Web Share -------------------------------------------------------
  if (!navigator.share || !navigator.canShare) {
    navigator.canShare = function (data) {
      return !!data && !!(data.url || data.text || data.title || (data.files && data.files.length));
    };
    navigator.share = function (data) {
      var p = plugin();
      if (!p) return Promise.reject(new DOMException("Share unavailable", "NotAllowedError"));
      data = data || {};
      var files = Array.prototype.slice.call(data.files || []);
      return Promise.all(
        files.map(function (f) {
          return toBase64(f).then(function (b64) {
            return { data: b64, filename: f.name || "qr-code", mimeType: f.type || "" };
          });
        })
      ).then(function (encoded) {
        return p.share({ title: data.title, text: data.text, url: data.url, files: encoded });
      });
    };
  }
})();
