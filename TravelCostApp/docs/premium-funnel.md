# Premium funnel

`components/Premium/PayWall.tsx` is the one Premium page. Open it with `openPaywall(navigation, source, next?)` from `util/paywall.ts`, never with `navigate("Paywall")`: the source picks the headline and is in every event. `next` is the step someone was blocked on; they land there after buying.

## Ways in

| Source | Where |
| --- | --- |
| `settings` | Settings > Become a Premium Nomad |
| `budget_limit` | New budget with 2 budgets: note on top of the form, and on saving |
| `expense_limit` | 25 or fewer of the 500 free expenses left: note in the expense form, and on saving |
| `custom_categories` | New category, edit categories, reorder |
| `exchange_rate` | Settings > refresh the exchange rate |
| `first_expenses` | Once per device, after the third added expense |
| `banner` | Overview, once a day from the third day on |
| `premium_status` | Premium status without Premium |

## Events in Vexo

`paywall_viewed` > `paywall_plan_selected` > `purchase_started` > `package_purchased` (and `trial_started`), `purchase_cancelled`, `purchase_pending` or `purchase_failed`. Closing is `paywall_back_pressed`. All carry `source`; the purchase events also carry `plan` and `hasFreeTrial`.

## Prices and trials

Nothing is written into the app. Plans, prices and trials come from the current RevenueCat offering, the saving is worked out from the real prices, and a trial shows only when Apple says this account still gets it. A new trial or price in App Store Connect needs no app update.

During a trial that will renew, a local notification comes two days before the first payment (`util/trial-reminder.ts`). It is removed after cancelling.
