// In-memory Firebase RTDB REST fake that meters download bytes.
export type Meter = { bytes: number; calls: number; byKind: Record<string, { bytes: number; calls: number }> };

const typeRank = (v: unknown) =>
  v === null || v === undefined ? 0 : v === false ? 1 : v === true ? 2 : typeof v === "number" ? 3 : typeof v === "string" ? 4 : 5;
function cmp(a: unknown, b: unknown) {
  const ra = typeRank(a), rb = typeRank(b);
  if (ra !== rb) return ra - rb;
  if (ra === 3) return (a as number) - (b as number);
  if (ra === 4) return (a as string) < (b as string) ? -1 : (a as string) > (b as string) ? 1 : 0;
  return 0;
}

/** Replaces `{ ".sv": "timestamp" }` with the time, as the real database does. */
function resolveServerValues(value: any, now: number): any {
  if (!value || typeof value !== "object" || value instanceof Date) return value;
  if (value[".sv"] === "timestamp") return now;
  if (Array.isArray(value)) return value.map((v) => resolveServerValues(v, now));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, resolveServerValues(v, now)])
  );
}

export function createFakeRtdb(root: any) {
  // How far the clock of the calling device is ahead of the database.
  const clock = { deviceAheadBy: 0 };
  const rules = {
    // Whether the rules have `.indexOn: "serverTimestamp"`.
    hasIndex: true,
    // Off for the firebase CLI, which no rule binds.
    areChecked: true,
  };
  const serverNow = () => Date.now() - clock.deviceAheadBy;
  const meter: Meter = { bytes: 0, calls: 0, byKind: {} };
  const parse = (url: string) => {
    const u = new URL(url);
    const path = u.pathname.replace(/\.json$/, "").split("/").filter(Boolean);
    return { path, q: u.searchParams };
  };
  const get = (path: string[]) => path.reduce((n: any, k) => (n == null ? undefined : n[k]), root);
  const set = (path: string[], value: any) => {
    const v = resolveServerValues(value, serverNow());
    let n = root;
    for (const k of path.slice(0, -1)) n = n[k] ??= {};
    if (v === null) delete n[path[path.length - 1]];
    else n[path[path.length - 1]] = v;
    return v;
  };
  const refuse = () => {
    throw Object.assign(new Error("Request failed with status code 401"), {
      response: { status: 401, data: { error: "Permission denied" } },
    });
  };
  /** As the rules: no Expenses in a trip, no fragments of one in `expenses/`. */
  const checkExpenseWrite = (path: string[], written: any) => {
    if (!rules.areChecked || written === null) return;
    if (path[0] === "trips" && path[3] === "expenses") refuse();
    if (path[0] !== "expenses" || path.length < 4) return;
    const [record, field] = [path.slice(0, 4), path[4]];
    const after = field ? { ...get(record), [field]: written } : written;
    if (after.amount == null || after.date == null) refuse();
  };
  const kindOf = (path: string[], q: URLSearchParams) => {
    const p = path.map((s, i) => (i === 1 && path[0] === "trips" ? "$trip" : i === 1 && path[0] === "users" ? "$uid" : path[0] === "expenses" && i > 0 ? ["$trip", "$uid", "$id"][i - 1] : s)).join("/");
    return p + (q.get("shallow") ? "?shallow" : "") + (q.get("orderBy") ? "?delta" : "");
  };
  const record = (kind: string, data: unknown) => {
    const bytes = data === undefined ? 4 : JSON.stringify(data ?? null).length;
    meter.bytes += bytes; meter.calls++;
    const k = (meter.byKind[kind] ??= { bytes: 0, calls: 0 });
    k.bytes += bytes; k.calls++;
  };
  const axiosImpl = {
    get: async (url: string) => {
      const { path, q } = parse(url);
      let data = get(path);
      if (q.get("shallow") && data && typeof data === "object") data = Object.fromEntries(Object.keys(data).map((k) => [k, true]));
      const orderBy = q.get("orderBy");
      if (orderBy && !rules.hasIndex) {
        throw Object.assign(new Error("Request failed with status code 400"), {
          response: {
            status: 400,
            data: { error: `Index not defined, add ".indexOn": ${orderBy}, for path "/${path.join("/")}", to the rules` },
          },
        });
      }
      if (orderBy && data && typeof data === "object") {
        const child = JSON.parse(orderBy);
        const startAt = q.has("startAt") ? JSON.parse(q.get("startAt")!) : undefined;
        data = Object.fromEntries(Object.entries(data).filter(([, v]: any) => startAt === undefined || cmp(v?.[child], startAt) >= 0));
      }
      record(kindOf(path, q), data);
      return { data: data ?? null, headers: { date: new Date(serverNow()).toUTCString() } };
    },
    // Both answer with what was written, server values filled in. A patch can
    // name deeper paths ("trips/t1/name"); it is applied as a whole or refused.
    patch: async (url: string, body: any) => {
      const { path } = parse(url);
      const written = Object.entries(resolveServerValues(body, serverNow())).map(
        ([key, value]) => ({ to: key.split("/"), value: value as any })
      );
      for (const { to, value } of written) {
        checkExpenseWrite([...path, ...to], value);
      }
      const data: any = {};
      for (const { to, value } of written) {
        set([...path, ...to], value);
        to.reduce(
          (n: any, k, i) => (n[k] = i === to.length - 1 ? value : n[k] ?? {}),
          data
        );
      }
      return { data };
    },
    put: async (url: string, body: any) => { const { path } = parse(url); checkExpenseWrite(path, body); return { data: set(path, body) }; },
    post: async (url: string, body: any) => { const { path } = parse(url); const id = "-N" + Math.random().toString(36).slice(2); set([...path, id], body); return { data: { name: id } }; },
    delete: async (url: string) => { const { path } = parse(url); set(path, null); return { data: null }; },
  };
  return { root, meter, axiosImpl, clock, rules };
}

export function makeTrip(opts: { uids: string[]; expensesPerUid: number; withServerTs?: boolean; withEditedTs?: boolean }) {
  const trip: any = { tripName: "Big", tripCurrency: "EUR", totalBudget: "1000", dailyBudget: "10", travellers: {} };
  const base = 1_700_000_000_000;
  for (const uid of opts.uids) {
    trip.travellers["-k" + uid] = { uid, userName: uid, touched: false };
    const exps: any = {};
    for (let i = 0; i < opts.expensesPerUid; i++) {
      exps[`-e${uid}${i}`] = {
        amount: 12.5, calcAmount: 12.5, category: "food", currency: "EUR", country: "DE",
        date: new Date(base).toISOString(), startDate: new Date(base).toISOString(), endDate: new Date(base).toISOString(),
        description: "Lunch at a place with a moderately long name " + i, uid, whoPaid: uid, splitType: "EQUAL",
        splitList: opts.uids.map((u) => ({ userName: u, amount: 12.5 / opts.uids.length })),
        ...(opts.withEditedTs === false ? {} : { editedTimestamp: String(base + i) }),
        ...(opts.withServerTs === false ? {} : { serverTimestamp: base + i }),
      };
    }
    trip[uid] = { expenses: exps };
  }
  return trip;
}

/** One trip, and its Expenses in their own node, as the app stores them. */
export function makeDatabase(tripid: string, opts: Parameters<typeof makeTrip>[0]) {
  const trip = makeTrip(opts);
  const ledgers: any = {};
  for (const uid of opts.uids) {
    ledgers[uid] = trip[uid].expenses;
    delete trip[uid];
  }
  return { trips: { [tripid]: trip }, expenses: { [tripid]: ledgers } };
}
