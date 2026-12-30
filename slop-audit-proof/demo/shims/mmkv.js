const P = "mmkv:";
export class MMKV {
  set(k, v) { localStorage.setItem(P + k, String(v)); }
  getString(k) { return localStorage.getItem(P + k) ?? undefined; }
  getNumber(k) { const v = localStorage.getItem(P + k); return v == null ? undefined : Number(v); }
  getBoolean(k) { const v = localStorage.getItem(P + k); return v == null ? undefined : v === "true"; }
  delete(k) { localStorage.removeItem(P + k); }
  contains(k) { return localStorage.getItem(P + k) != null; }
  getAllKeys() { return Object.keys(localStorage).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length)); }
  clearAll() { this.getAllKeys().forEach((k) => this.delete(k)); }
  addOnValueChangedListener() { return { remove() {} }; }
}
