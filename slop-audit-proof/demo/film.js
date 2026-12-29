// node film.js <phone|ipad> <en|de>: the steps of the store video, [ms, steps], as JSON
const [, , kind, lang] = process.argv, de = lang === "de";
const home = (screen) => ["Home", { screen }];
const add = (t) => [[t, { nav: ["CategoryPick"] }], [t + 1400, { nav: ["ManageExpense", { pickedCat: "coffee" }] }], [t + 2500, { amount: "95" }], [t + 3200, { text: de ? "Mango-Shake" : "Mango shake" }], [t + 4800, { submit: true }]];
const film = {
  phone: [[1600, { period: "month" }], [2600, { scroll: 620 }], [4100, { scroll: 0 }], [4700, { period: "day" }], ...add(5200), [12200, { nav: home("Overview") }], [14000, { bars: false, period: "month" }], [15900, { pie: 2 }], [17700, { nav: home("Financial") }], [20600, { nav: home("Profile") }]],
  ipad: [[1500, { scroll: 520 }], [3300, { scroll: 0 }], [4300, { period: "day" }], ...add(5000), [12000, { nav: home("Overview"), period: "month" }], [14200, { pie: 2 }], [16000, { nav: home("Finder") }], [16900, { typeQuery: de ? "zug" : "train" }], [19600, { nav: home("Financial") }], [22200, { nav: home("Profile") }]],
};
module.exports = film; if (require.main === module) console.log(JSON.stringify(film[kind]));
