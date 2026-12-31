#!/usr/bin/env node
/**
 * Removes the Expenses from the trips (`trips/<tripId>/<uid>/expenses`) once
 * `expenses/<tripId>/<uid>` has them all (#406). When to run it, and what has
 * to happen before: docs/rtdb-rules.md, "Removing the Expenses from the trips".
 *
 * Refuses to start while the live rules still take Expenses in a trip, or while
 * one Expense is missing or older in its own node. Backs up the whole database
 * first, to ~/rtdb-rollout/<timestamp>-remove-trip-expenses/, with a
 * restore.json that puts back what was removed.
 *
 * Runs through the firebase CLI (`firebase login` first):
 *   node scripts/remove-trip-expenses.js --dry-run
 *   node scripts/remove-trip-expenses.js --trip-id=<tripId>
 *   node scripts/remove-trip-expenses.js
 *
 * Options as in backfill-expenses.js: --batch-size, --delay, FIREBASE_CLI.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  planTrip,
  describeTrip,
  isRecord,
  sleep,
  readOptions,
  openDatabase,
  confirmInTerminal,
} = require("./backfill-expenses");

const tripPath = (tripId, uid, id) => `trips/${tripId}/${uid}/expenses/${id}`;

async function doTripsTakeExpenses(db) {
  const live = await db.get(".settings/rules");
  const { expenses } = live?.rules?.trips?.$tripId?.$userId ?? {};
  return String(expenses?.[".validate"]) !== "false";
}

/** What to remove, as the update that would put it back. */
function planRemoval(database, tripId, log) {
  const { trips = {}, expenses: ownNodes = {} } = database;
  if (tripId && !trips[tripId]) throw new Error(`There is no trip ${tripId}`);
  const restore = {};
  let notCopied = 0;
  for (const [id, trip] of Object.entries(trips)) {
    if (!isRecord(trip) || (tripId && id !== tripId)) continue;
    const { counts } = planTrip(id, trip, ownNodes[id]);
    if (counts.inTrip) log(describeTrip(id, counts));
    notCopied += counts.toCopy;
    for (const [uid, node] of Object.entries(trip)) {
      if (!isRecord(node) || !isRecord(node.expenses)) continue;
      for (const [expenseId, expense] of Object.entries(node.expenses)) {
        const dbPath = tripPath(id, uid, expenseId);
        if (isRecord(expense)) restore[dbPath] = expense;
        else if (expense != null) log(`${dbPath}: no Expense, stays`);
      }
    }
  }
  return { restore, notCopied };
}

/**
 * @param db as for runBackfill
 * @returns {Promise<{removed: number, left: number}>} Expenses in the trips
 */
async function removeTripExpenses(db, options) {
  const {
    tripId,
    dryRun = false,
    batchSize = 500,
    delayMs = 500,
    log = console.log,
    wait = sleep,
    confirm = async () => true,
    saveBackup,
  } = options;

  const problems = [];
  if (await doTripsTakeExpenses(db)) {
    problems.push("The live rules still take Expenses in a trip: deploy the rules of #406 first.");
  }
  // One download, so that both places are from the same moment.
  const database = (await db.get("")) ?? {};
  const { restore, notCopied } = planRemoval(database, tripId, log);
  const paths = Object.keys(restore);
  if (notCopied > 0) {
    problems.push(`${notCopied} Expenses are missing or older in their own node: run scripts/backfill-expenses.js first.`);
  }
  if (dryRun) {
    problems.forEach((problem) => log(problem));
    return { removed: 0, left: paths.length };
  }
  if (problems.length > 0) throw new Error(problems.join("\n"));
  if (paths.length === 0 || !(await confirm(paths.length))) {
    return { removed: 0, left: paths.length };
  }

  await saveBackup(database, restore);
  for (let start = 0; start < paths.length; start += batchSize) {
    if (start > 0) await wait(delayMs);
    const batch = paths.slice(start, start + batchSize);
    await db.update(Object.fromEntries(batch.map((dbPath) => [dbPath, null])));
    log(`  removed ${start + batch.length}/${paths.length}`);
  }

  const after = planRemoval((await db.get("")) ?? {}, undefined, () => undefined);
  const left = paths.filter((dbPath) => dbPath in after.restore).length;
  return { removed: paths.length - left, left };
}

function saveBackupIn(directory) {
  return (database, restore) => {
    // Travellers' data: for this user only.
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    const files = { "database-backup.json": database, "restore.json": restore };
    for (const [name, content] of Object.entries(files)) {
      const file = path.join(directory, name);
      fs.writeFileSync(file, JSON.stringify(content), { mode: 0o600, flag: "wx" });
      console.log(`  saved ${file}`);
    }
  };
}

async function main() {
  const options = readOptions();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const directory = path.join(os.homedir(), "rtdb-rollout", `${timestamp}-remove-trip-expenses`);
  const { removed, left } = await removeTripExpenses(openDatabase(), {
    ...options,
    saveBackup: saveBackupIn(directory),
    confirm: (count) =>
      confirmInTerminal(
        `remove ${count} Expenses from ${options.tripId ? `trip ${options.tripId}` : "all trips"}, after a backup? Their own node keeps them.`
      ),
  });
  console.log(
    options.dryRun
      ? `Dry run: nothing was changed, ${left} Expenses to remove.`
      : `Removed ${removed} Expenses from the trips, ${left} left.`
  );
  if (left > 0 && !options.dryRun) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { removeTripExpenses };
