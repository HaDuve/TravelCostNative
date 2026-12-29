// Made-up trip for the store pictures. Dates are relative to today, texts follow globalThis.__demoLang.
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const de = () => globalThis.__demoLang === "de";
const t = (en, d) => (de() && d ? d : en);
const RATE = { EUR: 1, VND: 30000, LAK: 25000, THB: 37 };
const CUR = { Vietnam: "VND", Laos: "LAK", Thailand: "THB", Germany: "EUR" };
const T = ["Lena", "Mai", "Jonas"];
const CATS = () => [
  { id: 1, icon: "fast-food-outline", color: "#434343", cat: "food", catString: t("Food", "Essen") },
  { id: 2, icon: "airplane-outline", color: "#434343", cat: "international-travel", catString: t("Flights", "Flüge") },
  { id: 3, icon: "bed-outline", color: "#434343", cat: "accomodation", catString: t("Accommodation", "Unterkunft") },
  { id: 4, icon: "car-outline", color: "#434343", cat: "national-travel", catString: t("Transport", "Transport") },
  { id: 5, icon: "cafe-outline", color: "#434343", cat: "coffee", catString: t("Coffee", "Kaffee") },
  { id: 6, icon: "bicycle-outline", color: "#434343", cat: "activities", catString: t("Activities", "Ausflüge") },
  { id: 7, icon: "basket-outline", color: "#434343", cat: "other", catString: t("Other", "Andere") },
];
// [category, en, de, price in EUR]
const POOL = {
  Vietnam: [["food", "Pho", null, 2.2], ["food", "Banh mi", null, 1.3], ["food", "Seafood in Da Nang", "Fisch in Da Nang", 14], ["coffee", "Egg coffee", "Eierkaffee", 1.7], ["national-travel", "Night train", "Nachtzug", 31], ["accomodation", "Homestay", null, 24], ["activities", "Ha Long boat trip", "Bootstour Ha Long", 38], ["other", "SIM card", "SIM-Karte", 8], ["other", "Laundry", "Wäsche", 2.6]],
  Laos: [["food", "Noodle soup", "Nudelsuppe", 2.1], ["food", "Riverside dinner", "Essen am Fluss", 13], ["coffee", "Iced coffee", "Eiskaffee", 1.4], ["national-travel", "Train ticket", "Zugticket", 19], ["accomodation", "Guesthouse", "Pension", 21], ["activities", "Kuang Si waterfall", "Kuang-Si-Wasserfall", 6], ["other", "Night market", "Nachtmarkt", 9]],
  Thailand: [["food", "Pad thai", null, 2.2], ["food", "Dinner for three", "Abendessen zu dritt", 16], ["coffee", "Flat white", null, 2.4], ["national-travel", "Songthaew", null, 1.6], ["accomodation", "Hostel", null, 18], ["activities", "Cooking class", "Kochkurs", 27], ["other", "Sun cream", "Sonnencreme", 7]],
};
// The last days are written out, so that every picture tells the same story. [days ago, time, category, en, de, country, amount, paid by, split]
const STORY = [
  [0, "19:40", "food", "Night market", "Nachtmarkt", "Thailand", 420, "Mai", 1], [0, "16:15", "accomodation", "Hostel", "Hostel", "Thailand", 540, "Lena", 1], [0, "13:05", "national-travel", "Border bus", "Grenzbus", "Laos", 180000, "Jonas", 0], [0, "14:20", "activities", "Boat ride", "Bootsfahrt", "Thailand", 200, "Mai", 1], [0, "11:10", "food", "Noodle soup", "Nudelsuppe", "Laos", 55000, "Lena", 0], [0, "09:30", "coffee", "Iced coffee", "Eiskaffee", "Laos", 35000, "Lena", 0], [0, "08:45", "food", "Baguette", "Baguette", "Laos", 30000, "Lena", 0],
  [1, "19:20", "food", "River dinner", "Fischessen", "Laos", 390000, "Lena", 1], [1, "11:00", "activities", "Waterfall", "Wasserfall", "Laos", 450000, "Mai", 1], [1, "09:15", "coffee", "Iced coffee", "Eiskaffee", "Laos", 32000, "Lena", 0],
  [2, "18:50", "other", "Night market", "Nachtmarkt", "Laos", 260000, "Lena", 0], [2, "12:30", "food", "Noodle soup", "Nudelsuppe", "Laos", 55000, "Jonas", 0], [2, "08:10", "national-travel", "Train north", "Zug in den Norden", "Laos", 510000, "Lena", 1],
  [3, "20:00", "accomodation", "Guesthouse", "Pension", "Laos", 520000, "Jonas", 1], [3, "14:10", "activities", "Kayak tour", "Kajaktour", "Laos", 310000, "Lena", 1],
  [4, "19:10", "food", "Lao barbecue", "Lao-Barbecue", "Laos", 280000, "Mai", 1], [4, "10:40", "coffee", "Iced coffee", "Eiskaffee", "Laos", 32000, "Lena", 0],
  [5, "17:30", "national-travel", "Train ticket", "Zugticket", "Laos", 240000, "Lena", 1], [5, "12:15", "food", "Noodle soup", "Nudelsuppe", "Laos", 60000, "Lena", 0], [5, "09:00", "other", "SIM card", "SIM-Karte", "Laos", 200000, "Lena", 0],
  [6, "21:00", "accomodation", "Hotel", "Hotel", "Laos", 760000, "Mai", 1], [6, "13:20", "food", "Lunch", "Mittagessen", "Laos", 120000, "Lena", 1],
  [7, "15:45", "national-travel", "Bus to Laos", "Bus nach Laos", "Vietnam", 850000, "Lena", 1], [7, "08:20", "food", "Pho", null, "Vietnam", 65000, "Lena", 0],
];
function make({ long = false, travellers = T } = {}) {
  const r = rng(42), out = {}; let id = 0;
  const add = (d, time, category, description, country, amount, whoPaid, split, x = {}) => { const currency = CUR[country], dt = day(-d), [h, m] = time.split(":"); dt.setHours(+h, +m);
    out["e" + String(++id).padStart(3, "0")] = { uid: "u" + (travellers.indexOf(whoPaid) + 1), amount, calcAmount: +(amount / RATE[currency]).toFixed(2), category, categoryString: category, description, currency, country, whoPaid, date: dt.toISOString(), startDate: dt.toISOString(), endDate: dt.toISOString(), splitType: split ? "EQUAL" : "SELF", splitList: split ? travellers.map((u) => ({ userName: u, amount: +(amount / travellers.length).toFixed(2) })) : [], paidBack: "not paid", editedTimestamp: dt.getTime(), serverTimestamp: dt.getTime(), isSpecialExpense: false, ...x }; };
  const nm = (n) => travellers[T.indexOf(n)] ?? travellers[0];
  add(45, "11:20", "international-travel", t("Flight to Hanoi", "Flug nach Hanoi"), "Germany", 612.4, nm("Lena"), 0, { isSpecialExpense: true });
  for (let d = 44; d >= 8; d--) { const pool = POOL.Vietnam, n = 1 + Math.floor(r() * 3), used = new Set(); for (let i = 0; i < n; i++) { const k = Math.floor(r() * pool.length); if (used.has(k)) continue; used.add(k); const [c, en, g, eur] = pool[k];
    add(d, `${8 + i * 5}:${String(10 + Math.floor(r() * 45))}`, c, t(en, g), "Vietnam", Math.round((eur * RATE.VND * (0.8 + r() * 0.4)) / 5000) * 5000, travellers[Math.floor(r() * travellers.length)], eur > 8 && r() > 0.3); } }
  for (const [d, time, c, en, g, country, amount, who, split] of STORY) add(d, time, c, t(en, g), country, amount, nm(who), split);
  if (long) { add(0, "10:00", "food", "Abschiedsabendessen mit der ganzen Reisegruppe im Dachterrassenrestaurant", "Vietnam", 12480000, travellers[0], 1); add(0, "10:10", "other", "Motorbike deposit", "Vietnam", 154000000, travellers[0], 1); }
  return out;
}
function db(o = {}) {
  const who = o.travellers ?? T, roster = {}; who.forEach((n, i) => (roster["u" + (i + 1)] = { uid: "u" + (i + 1), userName: n, touched: false }));
  const trip = (name, exp, extra) => ({ tripName: name, totalBudget: "3500", dailyBudget: "50", tripCurrency: "EUR", startDate: day(-45).toISOString(), endDate: day(30).toISOString(), isPaid: "not paid", isPaidTimestamp: 0, isDynamicDailyBudget: false, isImplicitDefault: false, travellers: roster, members: { u1: true }, u1: { expenses: exp }, categories: JSON.stringify(CATS()), ...extra });
  const all = o.empty ? null : make({ ...o, travellers: who }), entries = Object.entries(make({ travellers: who }));
  const some = (n, k) => Object.fromEntries(entries.slice(n, k));
  return {
    users: { u1: { userName: who[0], currentTrip: "t1", tripHistory: o.empty ? ["t1"] : ["t1", "t2", "t3"], locale: globalThis.__demoLang ?? "en" }, u2: { userName: who[1] }, u3: { userName: who[2] } },
    trips: { t1: trip(o.empty ? "Your budget" : o.long ? "Südostasien-Rundreise Winterhalbjahr 2026/2027" : t("Southeast Asia", "Südostasien"), all, o.empty ? { isImplicitDefault: true, totalBudget: "", dailyBudget: "", categories: null } : {}), t2: trip(t("Lisbon winter", "Winter in Lissabon"), some(1, 40), { totalBudget: "900" }), t3: trip(t("Shared flat", "WG-Kasse"), some(10, 30), { totalBudget: "400" }) },
    splitHistory: {}, server: { REVCAT_G: "g", REVCAT_A: "a", OPENAI: "", EXCHANGE: "x", FREEEXCHANGE: "x", BRAN: "", VEXO: "" },
  };
}
module.exports = { db, RATE };
