// Demo build for store pictures: made-up data in memory, no server, no account, no analytics.
import axios from "axios";
import { getLocales } from "expo-localization";
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); globalThis.localStorage[k] = String(v); }, removeItem: (k) => { mem.delete(k); delete globalThis.localStorage[k]; } };
globalThis.__premium = true;
globalThis.__demoLang = getLocales()[0]?.languageCode ?? "en";
const D = require("./fixtures").db();
const s = (k, v) => localStorage.setItem("secure:" + k, v);
s("firstStart", String(Date.now() - 9e9)); s("neverAskAgain", "true"); s("token", "tok"); s("tokenExpiry", String(Date.now() + 9e8)); s("refreshToken", "r"); s("uid", "u1"); s("currentTripId", "t1"); s("userName", "Lena"); s("lastCurrency", "VND"); s("lastCountry", "Vietnam");
const answer = (url, method, b) => {
  if (url.includes("jsonplaceholder")) return { size: 400000 };
  if (url.includes("raw.githubusercontent")) return "";
  const m = /^https:\/\/[^/]*firebasedatabase[^/]*\/([^?]*)(\?.*)?$/.exec(url);
  if (m) {
    const p = decodeURIComponent(m[1]).replace(/\.json$/, "").split("/").filter(Boolean), last = p.pop(); let n = D;
    for (const k of p) n = n?.[k] ?? (method !== "GET" ? (n[k] = {}) : undefined);
    if (method === "PUT") { n[last] = b; return b; }
    if (method === "PATCH") { n[last] = { ...n[last], ...b }; return b; }
    if (method === "DELETE") { if (n) delete n[last]; return null; }
    if (method === "POST") { const name = "n" + Date.now(); (n[last] ??= {})[name] = b; return { name }; }
    let v = n?.[last] ?? null; if (v && /shallow=true/.test(m[2] ?? "")) v = Object.fromEntries(Object.keys(v).map((k) => [k, true]));
    return v == null ? null : JSON.parse(JSON.stringify(v));
  }
  if (/exchange|currency|rates/i.test(url)) return { result: "success", rates: { EUR: 1, VND: 27500, USD: 1.1, THB: 38 }, conversion_rates: { EUR: 1, VND: 27500, USD: 1.1, THB: 38 } };
  return null;
};
axios.defaults.adapter = async (config) => {
  let b = config.data; try { b = JSON.parse(b); } catch {}
  const q = Object.entries(config.params ?? {}).map(([k, v]) => `${k}=${v}`).join("&");
  const url = config.url + (q ? (config.url.includes("?") ? "&" : "?") + q : "");
  await new Promise((r) => setTimeout(r, 40));
  return { data: answer(url, (config.method ?? "get").toUpperCase(), b), status: 200, statusText: "OK", headers: {}, config, request: {} };
};
// Pictures are steered from the Mac: http://127.0.0.1:8099/cmd returns {id, nav: [screen, params], period, query}
let done = null;
setInterval(async () => {
  try {
    const c = await (await fetch("http://127.0.0.1:8099/cmd?t=" + Date.now())).json();
    if (!c || c.id === done || !globalThis.__nav?.isReady?.()) return;
    done = c.id;
    if (c.period) globalThis.__setPeriod?.(c.period);
    if (c.back) globalThis.__nav.canGoBack() && globalThis.__nav.goBack();
    if (c.query != null) globalThis.__setQuery?.(c.query);
    if (c.nav) globalThis.__nav.navigate(...c.nav);
  } catch {}
}, 700);
