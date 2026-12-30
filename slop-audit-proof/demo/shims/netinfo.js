const st = () => { const on = !globalThis.__offline; return { type: on ? "wifi" : "none", isConnected: on, isInternetReachable: on, details: {} }; };
const N = { fetch: async () => st(), addEventListener: (f) => { f(st()); return () => {}; }, useNetInfo: st, configure() {} };
export default N; export const { fetch, addEventListener, useNetInfo, configure } = N;
export const NetInfoStateType = { none: "none", wifi: "wifi", cellular: "cellular", unknown: "unknown" };
