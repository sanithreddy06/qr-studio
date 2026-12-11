// Evaluates JavaScript in the app's WebView over the Chrome DevTools protocol
// (debug build only). Usage: node cdp.mjs <port> '<expression>'
// Prints the JSON result; exits 1 on an exception. Promises are awaited.
const [port, expression] = process.argv.slice(2);
const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = pages.find((p) => p.type === "page" && /^https:\/\/qr\.saisanith\.in/.test(p.url)) ?? pages[0];
if (!page) {
  console.error("no page");
  process.exit(1);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
ws.send(
  JSON.stringify({
    id: 1,
    method: "Runtime.evaluate",
    params: { expression, awaitPromise: true, returnByValue: true, userGesture: true },
  })
);
const msg = await new Promise((resolve) => {
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id === 1) resolve(m);
  };
});
ws.close();
const r = msg.result ?? {};
if (r.exceptionDetails || msg.error) {
  console.error(JSON.stringify(r.exceptionDetails ?? msg.error));
  process.exit(1);
}
console.log(JSON.stringify(r.result?.value));
