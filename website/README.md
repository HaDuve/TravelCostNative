# Website for Budget for Nomads

Live at https://budgetfornomads.web.app (English) and https://budgetfornomads.web.app/de/ (German).
Static files on Firebase Hosting, in the Firebase project the app already uses (`travelcostnative`, site `budgetfornomads`).

| Path | What |
|---|---|
| `build.mjs` | all texts in both languages and the page template, writes the HTML files in `public/` |
| `public/page.css`, `public/page.js` | look and motion of this site |
| `public/scrollcraft.js`, `public/scrollcraft.css` | [scroll-craft](https://github.com/nateherkai/scroll-craft) engine, unmodified, MIT |
| `public/assets/en`, `public/assets/de` | app screens cut from the App Store images |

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

- Free limits (two budgets, about 500 expenses each) come from `TravelCostApp/confAppConstants.ts`.
- The sample trip (rate 173.21, daily budget €95) matches the App Store images.
