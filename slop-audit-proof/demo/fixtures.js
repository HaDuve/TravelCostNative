// Deterministic demo trip; dates are relative to today.
function rng(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const DE = { "Pho at the corner": "Pho an der Ecke", "Dinner Hoan Kiem": "Abendessen Hoan Kiem", "Grab to station": "Grab zum Bahnhof", "Night train": "Nachtzug", "SIM card": "SIM-Karte", "Museum tickets": "Museumstickets", "Egg coffee": "Eierkaffee", "Laundry": "Wäsche", "Flight to Hanoi": "Flug nach Hanoi", "Lisbon winter": "Winter in Lissabon", "Groceries": "Einkäufe" };
const tr = (t) => (globalThis.__demoLang === "de" && DE[t]) || t;
const items = [["food","Pho at the corner","VND",60000],["food","Banh mi","VND",35000],["food","Dinner Hoan Kiem","VND",480000],["national-travel","Grab to station","VND",92000],["national-travel","Night train","VND",950000],["other","SIM card","VND",220000],["other","Museum tickets","VND",120000],["accomodation","Homestay","VND",780000],["food","Egg coffee","VND",45000],["other","Laundry","VND",70000]];
const RATE = 27500;
function make({ long = false, travellers = ["Lena","Mai","Jonas"] } = {}) {
  const r = rng(42), out = {}; let id = 0;
  const T = travellers;
  const add = (d, e) => { const key = "e" + String(++id).padStart(3, "0"); const who = e.whoPaid ?? T[Math.floor(r() * T.length)]; const calc = e.currency === "EUR" ? e.amount : +(e.amount / RATE).toFixed(2);
    const split = e.split ?? r() > 0.45; const dt = day(d); dt.setHours(8 + Math.floor(r() * 12), Math.floor(r() * 60));
    out[key] = { uid: "u1", amount: e.amount, calcAmount: calc, category: e.category, categoryString: e.category, description: tr(e.description), currency: e.currency, country: e.country ?? "Vietnam", whoPaid: who, date: dt.toISOString(), startDate: dt.toISOString(), endDate: (e.end ?? dt).toISOString(), splitType: split ? "EQUAL" : "SELF", splitList: split ? T.map((u) => ({ userName: u, amount: +(e.amount / T.length).toFixed(2) })) : [], paidBack: "not paid", editedTimestamp: dt.getTime(), serverTimestamp: dt.getTime(), rangeId: e.rangeId, duplOrSplit: e.duplOrSplit, isSpecialExpense: !!e.special }; };
  for (let d = -45; d <= 0; d++) { const n = d === 0 ? 4 : d === -1 ? 3 : Math.floor(r() * 4); for (let i = 0; i < n; i++) { const [c, desc, cur, amt] = items[Math.floor(r() * items.length)]; add(d, { category: c, description: desc, currency: cur, amount: Math.round(amt * (0.7 + r() * 0.6) / 1000) * 1000 }); } }
  add(-45, { category: "international-travel", description: "Flight to Hanoi", currency: "EUR", amount: 612.4, country: "Germany", whoPaid: T[0], split: false, special: true });
  if (long) { add(0, { category: "food", description: "Abschiedsabendessen mit der ganzen Reisegruppe im Dachterrassenrestaurant", currency: "VND", amount: 12480000, split: true }); add(0, { category: "other", description: "Motorbike deposit", currency: "VND", amount: 154000000, split: true }); }
  return out;
}
function db(o = {}) {
  const T = o.travellers ?? ["Lena","Mai","Jonas"], roster = {}; T.forEach((n, i) => roster["u" + (i + 1)] = { uid: "u" + (i + 1), userName: n, touched: false });
  const trip = (name, exp, extra) => ({ tripName: tr(name), totalBudget: "3500", dailyBudget: "45", tripCurrency: "EUR", startDate: day(-45).toISOString(), endDate: day(30).toISOString(), isPaid: "not paid", isPaidTimestamp: 0, isDynamicDailyBudget: false, isImplicitDefault: false, travellers: roster, members: { u1: true }, u1: { expenses: exp }, ...extra });
  const ex = o.empty ? null : make({ ...o, travellers: T });
  const few = Object.fromEntries(Object.entries(make({ travellers: T })).slice(0, 12));
  return {
    users: { u1: { userName: T[0], currentTrip: "t1", tripHistory: o.empty ? ["t1"] : ["t1", "t2", "t3"], locale: globalThis.__demoLang ?? "en" }, u2: { userName: T[1] }, u3: { userName: T[2] } },
    trips: { t1: trip(o.empty ? "Your budget" : o.long ? "Südostasien-Rundreise Winterhalbjahr 2026/2027" : "Vietnam & Laos", ex, o.empty ? { isImplicitDefault: true, totalBudget: "", dailyBudget: "" } : {}), t2: trip("Lisbon winter", few, { totalBudget: "900" }), t3: trip("Groceries", few, { totalBudget: "" }) },
    splitHistory: {}, server: { REVCAT_G: "g", REVCAT_A: "a", OPENAI: "", EXCHANGE: "x", FREEEXCHANGE: "x", BRAN: "", VEXO: "" },
  };
}
module.exports = { db };
