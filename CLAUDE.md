# TravelCostNative

Monorepo root; application code lives in [`TravelCostApp/`](TravelCostApp/).

Use domain terms from the glossary in [TravelCostApp/CONTEXT.md](TravelCostApp/CONTEXT.md) when naming, documenting, or discussing trip expenses, splits, balances, and settlements.

## Expo builds

At most **one iOS build on Expo (EAS Build) per calendar day**, Perth time (UTC+8), counting every iOS build of any profile, whoever started it, also failed and cancelled ones. Before `build:*:ios`, `build:*:all`, `build:dev`, `build:prod` or `eas build`, run `eas build:list --platform ios --limit 5` in `TravelCostApp/`. If one was created today, wait until tomorrow. OTA updates are not builds and are not limited.
