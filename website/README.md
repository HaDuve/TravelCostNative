# Website for Budget for Nomads

Live at https://budgetfornomads.web.app (English) and https://budgetfornomads.web.app/de/ (German).
Static files on Firebase Hosting, in the Firebase project the app already uses (`travelcostnative`, site `budgetfornomads`).

| Path | What |
|---|---|
| `build.mjs` | all texts in both languages and the page template, writes the HTML files in `public/` |
| `public/page.css`, `public/page.js` | look and motion of this site |
| `public/scrollcraft.js`, `public/scrollcraft.css` | [scroll-craft](https://github.com/nateherkai/scroll-craft) engine, unmodified, MIT |
| `public/assets/en`, `public/assets/de` | app screens from the iPhone simulator, showing the sample trip. `og.jpg` is the preview picture for shared links |

## Change a text

Edit `build.mjs`, never the HTML files, then:

```bash
node build.mjs
```

## Deploy

Run it in this folder. It only touches this website, not the app's functions or database rules.

```bash
firebase deploy --only hosting --project travelcostnative
```

## Keep in step with the app

- Free allows two trips, each with its own budget and about 500 expenses (`TravelCostApp/confAppConstants.ts`). Premium is what the paywall lists.
- The sample day is `DAY` in `build.mjs`: five prices in yen. English shows them in dollars (¥150.40 to $1), German in euros (173.21 ¥ to 1 €), the daily budget is 95 for three people. The build stops when the five amounts don't add up to the total.
- The app screens show the same day. When a price, a rate or the app's look changes, take them again: `today` (first screen and evening), `week`, `split`, `days`, `trips`. The numbers in the picture descriptions (`splitAlt`, `weekAlt`) are typed by hand.
- Prices of Premium are typed by hand (`premN`), from the App Store pages of the USA and Germany.
