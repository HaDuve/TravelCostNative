// Demo build for store pictures: made-up data in memory, no server, no account, no analytics.
import axios from "axios";
import { getLocales } from "expo-localization";
// The demo day is always 21:38 at the start, so that a new expense is the latest one and fits the 21:41 in the status bar.
const RealDate = Date, evening = new RealDate(); evening.setHours(21, 38, 0, 0); const shift = evening.getTime() - RealDate.now(), now = () => RealDate.now() + shift;
globalThis.Date = new Proxy(RealDate, { construct: (T, a) => (a.length ? new T(...a) : new T(now())), apply: () => new RealDate(now()).toString(), get: (T, k) => (k === "now" ? now : T[k]) });
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); globalThis.localStorage[k] = String(v); }, removeItem: (k) => { mem.delete(k); delete globalThis.localStorage[k]; } };
globalThis.__premium = true;
globalThis.__demoLang = getLocales()[0]?.languageCode ?? "en";
const { db, RATE } = require("./fixtures");
const D = db();
const s = (k, v) => localStorage.setItem("secure:" + k, v);
s("firstStart", String(Date.now() - 9e9)); s("neverAskAgain", "true"); s("token", "tok"); s("tokenExpiry", String(Date.now() + 9e8)); s("refreshToken", "r"); s("uid", "u1"); s("currentTripId", "t1"); s("userName", "Lena"); s("lastCurrency", "THB"); s("lastCountry", "Thailand");
localStorage.setItem("mmkv:categoryList", D.trips.t1.categories); // the app caches the trip's own categories only after the picker was opened once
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
  if (/exchange|currency|rates/i.test(url)) return { result: "success", rates: RATE, conversion_rates: RATE };
  return null;
};
axios.defaults.adapter = async (config) => {
  let b = config.data; try { b = JSON.parse(b); } catch {}
  const q = Object.entries(config.params ?? {}).map(([k, v]) => `${k}=${v}`).join("&");
  const url = config.url + (q ? (config.url.includes("?") ? "&" : "?") + q : "");
  await new Promise((r) => setTimeout(r, 40));
  return { data: answer(url, (config.method ?? "get").toUpperCase(), b), status: 200, statusText: "OK", headers: {}, config, request: {} };
};
// Steered from the Mac: http://127.0.0.1:8099/cmd returns {id, ...steps} or {id, play: [[ms, steps], ...]} for a recording.
const typeText = (set, text, ms = 110) => [...text].forEach((_, i) => setTimeout(() => set(text.slice(0, i + 1)), i * ms));
function run(c) {
  const g = globalThis;
  if (c.period) g.__setPeriod?.(c.period);
  if (c.back) g.__nav.canGoBack() && g.__nav.goBack();
  if (c.nav) g.__nav.navigate(...c.nav);
  if (c.query != null) g.__setQuery?.(c.query);
  if (c.typeQuery) typeText((v) => g.__setQuery?.(v), c.typeQuery);
  if (c.bars != null) g.__showBars?.(c.bars);
  if (c.pie != null) g.__setPie?.(c.pie);
  if (c.scroll != null) g.__list?.current?.scrollToOffset({ offset: c.scroll, animated: true });
  if (c.amount) typeText((v) => g.__input?.("amount", v), c.amount, 160);
  if (c.text) typeText((v) => g.__input?.("description", v), c.text, 85);
  if (c.submit) g.__submit?.();
}
let done = null;
setInterval(async () => {
  try {
    const c = await (await fetch("http://127.0.0.1:8099/cmd?t=" + Date.now())).json();
    if (!c || c.id === done || !globalThis.__nav?.isReady?.()) return;
    done = c.id;
    if (c.play) c.play.forEach(([ms, step]) => setTimeout(() => run(step), ms));
    else run(c);
  } catch {}
}, 700);
