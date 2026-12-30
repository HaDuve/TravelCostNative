// Made-up trip for the website's app screens: seven days in Japan, today is 8 October 2026, 20:12.
// English counts in dollars, German in euros. Prices are the same yen in both, and the five of today
// add up to the shown total to the cent in both currencies (website/build.mjs uses the same numbers).
const de = () => globalThis.__demoLang === "de";
const t = (en, d) => (de() && d ? d : en);
const MONEY = () => (de() ? { cur: "EUR", rate: 173.21 } : { cur: "USD", rate: 150.4 });
const RATES = () => { const { cur, rate } = MONEY(); return { [cur]: 1, JPY: rate, VND: cur === "USD" ? 26000 : 30000 }; };
const WHO = ["Mia", "Jonas", "Linh"];
const at = (dayOfOctober, time) => { const [h, m] = time.split(":"); return new Date(2026, 9, dayOfOctober, +h, +m); };
// [day, time, category, en, de, yen, paid by]
const JAPAN = [
  [2, "17:20", "national-travel", "Airport train", "Flughafenzug", 3000, "Mia"], [2, "20:10", "food", "Bento", "Bento", 1800, "Jonas"],
  [3, "09:40", "national-travel", "Day pass", "Tageskarte", 2400, "Mia"], [3, "12:30", "food", "Market lunch", "Essen am Markt", 3180, "Linh"], [3, "16:00", "food", "Matcha", "Matcha", 1800, "Mia"],
  [4, "11:00", "other", "Lockers", "Schließfächer", 1500, "Jonas"], [4, "15:00", "accomodation", "Hostel", "Hostel", 7500, "Mia"], [4, "19:30", "food", "Sushi", "Sushi", 3900, "Jonas"],
  [5, "10:15", "national-travel", "Train cards", "Fahrkarten", 3600, "Mia"], [5, "13:10", "food", "Curry", "Curry", 2700, "Linh"], [5, "15:00", "accomodation", "Hostel", "Hostel", 7500, "Mia"],
  [6, "08:30", "national-travel", "Train to Nikko", "Zug nach Nikko", 6000, "Mia"], [6, "13:30", "food", "Soba", "Soba", 3600, "Jonas"], [6, "18:00", "accomodation", "Ryokan", "Ryokan", 7500, "Mia"],
  [7, "11:00", "other", "Onsen", "Onsen", 5100, "Jonas"], [7, "15:30", "accomodation", "Hostel", "Hostel", 7500, "Mia"], [7, "19:00", "food", "Okonomiyaki", "Okonomiyaki", 4200, "Linh"],
  [8, "09:00", "food", "Onigiri", "Onigiri", 540, "Mia"], [8, "10:00", "national-travel", "Metro", "Metro", 780, "Jonas"], [8, "13:00", "food", "Ramen", "Ramen", 1980, "Mia"], [8, "15:00", "other", "teamLab", "teamLab", 4200, "Mia"], [8, "19:00", "food", "Izakaya", "Izakaya", 3900, "Jonas"],
];
function japan() {
  const { rate } = MONEY(), out = {};
  JAPAN.forEach(([d, time, category, en, g, yen, whoPaid], i) => { const dt = at(d, time);
    out["e" + String(i + 1).padStart(3, "0")] = { uid: "u" + (WHO.indexOf(whoPaid) + 1), amount: yen, calcAmount: yen / rate, category, categoryString: category, description: t(en, g), currency: "JPY", country: "Japan", whoPaid, date: dt.toISOString(), startDate: dt.toISOString(), endDate: dt.toISOString(), splitType: "EQUAL", splitList: WHO.map((u) => ({ userName: u, amount: yen / WHO.length })), paidBack: "not paid", editedTimestamp: dt.getTime(), serverTimestamp: dt.getTime(), isSpecialExpense: false }; });
  return out;
}
function vietnam() {
  const { cur } = MONEY(), out = {};
  [412.6, 318.4, 281.4].forEach((amount, i) => { const dt = new Date(2026, 8, 5 + i * 6, 12); out["v" + i] = { uid: "u1", amount, calcAmount: amount, category: "other", categoryString: "other", description: "Vietnam", currency: cur, country: "Vietnam", whoPaid: "Mia", date: dt.toISOString(), startDate: dt.toISOString(), endDate: dt.toISOString(), splitType: "SELF", splitList: [], paidBack: "not paid", editedTimestamp: dt.getTime(), serverTimestamp: dt.getTime(), isSpecialExpense: false }; });
  return out;
}
function db() {
  const { cur } = MONEY();
  const trip = (tripName, who, expenses, from, to, totalBudget, dailyBudget) => ({ tripName, totalBudget, dailyBudget, tripCurrency: cur, startDate: from.toISOString(), endDate: to.toISOString(), isPaid: "not paid", isPaidTimestamp: 0, isDynamicDailyBudget: false, isImplicitDefault: false, travellers: Object.fromEntries(who.map((n) => { const uid = "u" + (WHO.indexOf(n) + 1); return [uid, { uid, userName: n, touched: false }]; })), members: { u1: true }, u1: { expenses } });
  return {
    users: { u1: { userName: "Mia", currentTrip: "t1", tripHistory: ["t1", "t2"], locale: de() ? "de" : "en" }, u2: { userName: "Jonas" }, u3: { userName: "Linh" } },
    trips: { t1: trip("Japan", WHO, japan(), new Date(2026, 9, 2, 12), new Date(2026, 9, 26, 12), "2400", "95"), t2: trip("Vietnam", ["Mia", "Jonas"], vietnam(), new Date(2026, 8, 1, 12), new Date(2026, 8, 26, 12), "1100", "45") },
    splitHistory: {}, server: { REVCAT_G: "g", REVCAT_A: "a", OPENAI: "", EXCHANGE: "x", FREEEXCHANGE: "x", BRAN: "", VEXO: "" },
  };
}
module.exports = { db, RATES };
