const fn = () => Promise.resolve({});
const p = new Proxy(function () { return Promise.resolve(null); }, { get(t, k) {
  if (k === "__esModule") return true;
  if (k === "default") return p;
  if (k === "then" || typeof k === "symbol") return undefined;
  if (k === "useUpdates") return () => ({ currentlyRunning: {}, isUpdateAvailable: false, isUpdatePending: false });
  if (/^add.*Listener$/.test(k)) return () => ({ remove() {} });
  if (/^[A-Z]/.test(k)) return new Proxy({}, { get: (_, x) => String(x) });
  return fn;
}});
module.exports = p;
