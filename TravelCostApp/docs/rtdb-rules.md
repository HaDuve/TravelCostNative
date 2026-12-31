# Realtime Database rules

`database.rules.json` is the only source of the live RTDB rules. Never edit rules in the Firebase console.

## Who can access what

| Path | Read | Write |
|---|---|---|
| `trips/<tripId>` (metadata, categories, Travellers, Expenses, tokens, `premiumTravellers`) | members | members |
| `trips/<tripId>/tripName` | any signed-in user (join preview) | members |
| `trips/<tripId>/members/<uid>` | members | members; any signed-in user can add **their own** uid with `true` (joining by invite) |
| `expenses/<tripId>` (Expenses, see "Expenses in two places") | members of `<tripId>` | members of `<tripId>`; an Expense needs at least `amount` and `date` |
| new `trips/<pushId>` | n/a | signed-in user, if the new trip lists them under `members` and nothing is left of a deleted trip with that id |
| `splitHistory/<tripId>/<entryId>` (Split Summary change history) | members of `<tripId>` | members, **create only**: the entry must be new, authored by the caller (`byUid`), keyed by its own `id`, with a valid `kind`, bounded string lengths (`byName`/`userName` 100, `description` 500), `balanceChanges` as a collection of at most 100 `{userName: string, amount: number}` elements, an optional `range` (`rangeId`, `startDate`, `endDate`) and `days` (per-day lines of a grouped **Ranged expense** change), both validated for shape, and no other fields |
| `splitHistory/<tripId>` as a whole | see above | members, **delete only**, and only in the same write that deletes `trips/<tripId>` |
| `users/<uid>` | that user | that user |
| `users/<uid>/userName` | any signed-in user | that user |
| `server/<configKey>` | any signed-in user | nobody (console/admin only) |
| `server/feedback/<id>` | nobody | create only, with `uid` equal to the sender |
| `/`, `/trips`, `/expenses`, `/users`, `/server`, `/splitHistory` as a whole | nobody | nobody |

Split history sits beside `trips`, not under it, because the member write on `trips/<tripId>` cascades to everything below and could not be made append-only. Entries are never edited or deleted one by one. Deleting a trip deletes its history and its Expenses in the same write (`deleteTrip` sends one `PATCH` with all three paths set to `null`); on its own the history cannot be wiped while the trip exists. Until these rules are live that write is refused and the app deletes only the trip, which leaves its history and its copied Expenses behind. They are unreadable because the `members` are gone, and the rules refuse creating a trip under an id that still has any. App versions from before #448 always leave the history behind, those from before #405 the Expenses.

Limits of the history rules: rules cannot sum children, so "balance changes add up to zero" is not enforced there (the client computes it in integer cents; the history modal skips malformed rows rather than crashing). The cap of 500 entries per trip is not enforceable either, so it applies where history is read: the history modal ends at the newest 500 (`SPLIT_HISTORY_MAX_ENTRIES`). Older entries stay in the database, because letting members delete entries would end append-only. Entry ids start with the writing device's clock, so ordering and the paging cursor trust device clocks. The balance deltas are computed from the writing device's local state at edit time (see `CONTEXT.md`, Split history). Moving an Expense offline to a trip this device has never shown writes no entry on that trip, because its currency is unknown.

A trip member is a uid with `trips/<tripId>/members/<uid> = true`. The trip id works as the invite: anyone signed in who holds it can add themselves. The app writes membership when it:
- creates a trip (`storeTrip` sends `members` in the create request),
- joins a trip (`JoinTrip` calls `ensureTripMembership` before any trip read),
- loads a trip (`fetchTrip` calls `ensureTripMembership`, once per app session). This self-heals Travellers whose membership predates the `members` index.

## Index for syncing Expenses

`trips/<tripId>/<uid>/expenses` and `expenses/<tripId>/<uid>` have `.indexOn: ["serverTimestamp"]`. The app asks for Expenses newer than the newest one it has (`orderBy="serverTimestamp"&startAt=<newest + 1>`), and the database refuses that query without the index ("Index not defined", HTTP 400).

If the index is ever missing, the app logs `[SYNC-INDEX-MISSING]` and downloads that Traveller's Expenses in full on every check. Sync keeps working, but downloads grow: run `pnpm deploy:rules`.

## Expenses in two places

Expenses are moving from `trips/<tripId>/<uid>/expenses` to `expenses/<tripId>/<uid>` (#405), so that reading or writing a trip can never touch them. App versions from before #405 only know the place in the trip, so both are in use until #406 removes it.

| | What the app does |
|---|---|
| Write | Add, edit, delete and undo go to both places in one `PATCH`, with the same `serverTimestamp`. If that is refused, the write goes to the trip alone, and if that is refused too, to `expenses` alone. So this app version keeps saving after the switch below |
| Read | Both places, full or newer only. Of an Expense in both, the one with the newest `serverTimestamp` counts |
| Rules not deployed yet | Works in the trip alone and logs `[EXPENSES-NODE-REFUSED]` once per app start |

The trip has every Expense. `expenses` can miss some, or have an older version: what was not copied yet, and what an older app version changed. Requiring `amount` and `date` keeps fragments out: deleting an Expense that is not copied yet is refused there, and goes to the trip alone. The trip has no such rule, so a fragment there changes the copy instead of replacing it.

To fill `expenses`, after the rules are deployed:

```bash
node scripts/backfill-expenses.js --trip-id=<tripId> --dry-run
```
```bash
node scripts/backfill-expenses.js --trip-id=<tripId>
```
```bash
node scripts/backfill-expenses.js --dry-run
```
```bash
node scripts/backfill-expenses.js
```

Trip ids start with a dash, so `--trip-id` needs the `=`. The script needs `firebase login`, logs the counts per trip, asks before it writes, and only writes below `expenses`. A run for all trips also removes the copies of trips that an older app version deleted. Run it again any time: it copies what older app versions have changed since.

Until #406:

- A full download (app start, switching budgets) loads a copied Expense twice. Copying later keeps that time short.
- App versions from before 1.3.001 delete an Expense for good instead of marking it as deleted. Its copy stays, so newer versions still show it. The backfill counts these as "only in the own node".
- If an older app version runs on a device with a slow clock, its change can look older than the copy. Newer versions then show the copy.

## Removing the Expenses from the trips (#406)

After this, a trip holds only its metadata. It is a switch on one day, because older app versions can't save an Expense any more once the rules refuse it in the trip:

| App version | After the switch |
|---|---|
| With "to `expenses` alone" in the table above, or newer | Works as before |
| From 24 November 2026 (#428) on, but older than that | Changes wait on the device, and are sent once the app has updated itself |
| Older | New Expenses wait on the device. **Edits and deletes are lost** |

App versions from before #405 also show an empty trip after the removal, until they are updated. So the minimum version is the first one that saves to `expenses` alone. App version 1.3.007 gets it as an app update (OTA). 1.3.005 and 1.3.006 need an update of their own, everything older the App Store.

**When:** 14 days after that update is out, and once this counts `0 Expenses` as "Changed in the last 14 days by app versions from before #405". It only reads:

```bash
node scripts/backfill-expenses.js --dry-run
```

Deletes in that count can come from a current app version too, if the Expense was not copied yet. If it does not reach 0, publish the update for 1.3.005 and 1.3.006 too.

**The switch**, from `TravelCostApp/` on an up-to-date `main`, all on one day. Every step that changes production asks first:

1. Merge the PR that closes the trip for Expenses. Its app reads and writes only `expenses`, so **don't publish an app update until step 5 is done**.
2. Copy what is missing:
   ```bash
   node scripts/backfill-expenses.js
   ```
3. Deploy the rules. From here on older app versions can't save:
   ```bash
   scripts/rtdb-rollout.sh deploy
   ```
4. Copy what they changed in between:
   ```bash
   node scripts/backfill-expenses.js
   ```
5. Try the removal on one trip, open that trip in the app, then run it for all:
   ```bash
   node scripts/remove-trip-expenses.js --dry-run
   ```
   ```bash
   node scripts/remove-trip-expenses.js --trip-id=<tripId>
   ```
   ```bash
   node scripts/remove-trip-expenses.js
   ```
6. Publish the app update.

`remove-trip-expenses.js` refuses to start while the live rules still take Expenses in a trip, or while a single Expense is missing or older in `expenses`. It saves a backup of the whole database first.

**Undo:** each run leaves a `restore.json` in `~/rtdb-rollout/<timestamp>-remove-trip-expenses/`. This puts the Expenses back into the trips, as they were at the switch:

```bash
firebase database:update / ~/rtdb-rollout/<timestamp>-remove-trip-expenses/restore.json --project travelcostnative
```

To let older app versions save again, deploy `database.rules.json` from before step 1. Not with `scripts/rtdb-rollout.sh rollback`: that goes back to the rules from before #426.

## Commands

`firebase-tools` is not an app dependency. The scripts run a pinned version with `pnpm dlx firebase-tools@15.5.1`. Use the same for the manual commands below (`firebase …` stands for `pnpm dlx firebase-tools@15.5.1 …`, after `pnpm dlx firebase-tools@15.5.1 login`). The rules tests also need Java 21+.

From `TravelCostApp/`:

```bash
pnpm test:rules
```

```bash
pnpm deploy:rules
```

To roll back to the rules from before #426 (signed-in only), run `scripts/rtdb-rollout.sh rollback`. It deploys that rules file from git without touching your working tree.

Older app versions read `server` as a whole. After the deploy that read fails, and they fall back to the config keys they have already cached.

## Rolling out trip-membership rules (#426)

`scripts/rtdb-rollout.sh` runs every production step, from `TravelCostApp/` on an up-to-date `main`. Each step that changes production shows what it will do and asks first.

1. Publish the app update (OTA) that writes `members` (`/update-budget-app`). The `1.3.005r!` entry is critical, so it force-applies. Wait until most active devices have it. Older app versions can still use trips they are a member of after the deploy, but cannot create or join trips.
2. Log in and run the read-only checks (clean `main`, Java 21+, firebase login, token refresh allowed, anonymous access refused):
   ```bash
   pnpm dlx firebase-tools@15.5.1 login
   ```
   ```bash
   scripts/rtdb-rollout.sh preflight
   ```
3. Back up the database and backfill memberships from Traveller rosters, Expense owners and users' trip history. This only adds; re-running is safe:
   ```bash
   scripts/rtdb-rollout.sh backfill
   ```
4. Deploy: this runs preflight, a fresh backfill and the emulator tests, shows the rules, deploys, and verifies anonymous access is refused:
   ```bash
   scripts/rtdb-rollout.sh deploy
   ```
5. Watch for 48 h: Permission Denied counts in `pnpm dlx firebase-tools@15.5.1 database:profile`, the `[AUTH-FAILURE]` logs, and the RTDB downloads graph.
6. If Travellers are locked out:
   ```bash
   scripts/rtdb-rollout.sh rollback
   ```

Backups and update files are kept in `~/rtdb-rollout/<timestamp>/`.
