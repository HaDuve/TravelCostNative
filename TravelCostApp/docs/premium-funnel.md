# Premium funnel

`components/Premium/PayWall.tsx` is the one Premium page. Open it with `openPaywall(navigation, source, next?)` from `util/paywall.ts`, never with `navigate("Paywall")`: the source picks the headline and is in every event. `next` is the step someone was blocked on; they land there after buying.

## Ways in

| Source | Where |
| --- | --- |
| `settings` | Settings > Become a Premium Nomad |
| `budget_limit` | New budget with 2 budgets: note on top of the form, and on saving |
| `nomad_limit` | Inviting into a budget with 4 nomads, and joining one |
| `expense_limit` | 25 or fewer of the 500 free expenses left: note in the expense form, and on saving |
| `custom_categories` | New category, edit categories, reorder |
| `exchange_rate` | Settings > refresh the exchange rate |
| `first_expenses` | Once per device, after the third added expense |
| `banner` | Overview, once a day from the third day on |
| `premium_status` | Premium status without Premium |
| `first_day` | An answer to "What do you want to keep track of?" on the first, empty budget |

## What the page talks about

The first that fits:

1. The limit someone ran into (`budget_limit`, `nomad_limit`, `expense_limit`, `custom_categories`, `exchange_rate`).
2. "Welcome back" when Premium ended: the date, and how many own categories and budgets are still here.
3. What they said on the first day that they want to track.
4. "Every budget, no limits".

Without a limit and with 10 or more expenses in the open budget, their own numbers replace the line under the headline.

## 4 nomads per budget

Without Premium a budget takes `MAX_TRAVELLERS_NONPREMIUM` nomads (`util/nomad-limit.ts`). One nomad with Premium opens it for everyone. Nobody is removed from a budget that already has more.

- **Inviting:** a full budget opens the Premium page instead of the share sheet.
- **Joining:** the roster is only readable for members, so the app adds the membership, looks, and takes it back when the budget is full. The new nomad's own Premium counts too.
- **Who has Premium:** each app writes `trips/<tripId>/premiumTravellers/<uid> = true` on its own budgets and removes it after Premium ended (`useSyncPremiumTrips`).

The app applies the limit, not the database: rules cannot count children. Older app versions do not know it. A nomad with Premium counts for others only after opening a version that writes the note, so the message on joining says so.

## Moments

`util/premium-moments.ts` remembers per device what was asked and answered.

| Moment | When | Component |
| --- | --- | --- |
| First-day question | Online, no Premium, only one budget and no expense in it. Once; takes the place of the empty list | `FirstDayGoal.tsx` |
| One free own category | `MAX_OWN_CATEGORIES_NONPREMIUM` per budget, counted from its list. It can be edited and deleted without Premium | `util/category-list.ts` |
| Why someone closes the page | Once, when the plans have loaded and the source is not `first_day` | `CloseQuestion.tsx` |
| Next thing to try | During a free trial, until an own category, a third budget and a new exchange rate are done | `TrialStep.tsx` |

The closing question is answered in one tap: "It costs too much" shows the plans with monthly picked, "I don't want a subscription" with lifetime picked, "I don't need it yet" closes, "Something is missing" opens the feedback form.

## Events in Vexo

`paywall_viewed` > `paywall_plan_selected` > `purchase_started` > `package_purchased` (and `trial_started`), `purchase_cancelled`, `purchase_pending` or `purchase_failed`. Closing is `paywall_back_pressed`. All carry `source`; the purchase events also carry `plan` and `hasFreeTrial`.

| Event | Carries |
| --- | --- |
| `first_day_goal` | `goal`: `everyday`, `abroad`, `friends` or `later` |
| `paywall_close_reason` | `source`, `reason`: `price`, `subscription`, `not_yet` or `missing` |
| `trial_step_pressed` | `step`: `category`, `budget` or `rate` |

## Prices and trials

Nothing is written into the app. Plans, prices and trials come from the current RevenueCat offering, the saving is worked out from the real prices, and a trial shows only when Apple says this account still gets it. A new trial or price in App Store Connect needs no app update.

During a trial that will renew, a local notification comes two days before the first payment (`util/trial-reminder.ts`). It is removed after cancelling.
