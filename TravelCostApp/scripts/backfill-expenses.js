#!/usr/bin/env node
/**
 * Copies Expenses from the Trip node (`trips/<tripId>/<uid>/expenses`) to their
 * own node (`expenses/<tripId>/<uid>`), see docs/rtdb-rules.md, "Expenses in
 * two places" (#405).
 *
 * Records are copied as they are, with `serverTimestamp`, `editedTimestamp`,
 * soft-delete and Paid back state. Only writes below `expenses`, never below
 * `trips`. A copy that is newer than the one in the trip is kept. Copies of
 * trips that were deleted by an app version from before #405 are removed. Safe
 * to re-run: a second run only copies what those versions have changed since.
 *
 * Runs through the firebase CLI (`firebase login` first):
 *   node scripts/backfill-expenses.js --dry-run
 *   node scripts/backfill-expenses.js --trip-id=<tripId> --dry-run
 *   node scripts/backfill-expenses.js --trip-id=<tripId>
 *   node scripts/backfill-expenses.js
 *
 * Options: --batch-size <n> Expenses per write (default 500), --delay <ms>
 * between writes (default 500). FIREBASE_CLI overrides the CLI.
 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const readline = require("readline/promises");
const { isDeepStrictEqual, parseArgs } = require("util");

const PROJECT = "travelcostnative";
/** A change made while the script runs is copied by the next pass. */
const MAX_PASSES = 3;
/** How long old app versions must be silent before #406, see docs/rtdb-rules.md. */
const OLD_APP_DAYS = 14;

const isRecord = (value) => !!value && typeof value === "object";

/** As in util/expense-places.ts: decides which version is the newest. */
const savedAt = (expense) =>
  expense.serverTimestamp || Number(expense.editedTimestamp) || 0;

/** As in util/expense-places.ts: a fragment changes the copy, it doesn't replace it. */
const newCopyOf = (expense, copy) =>
  expense.amount != null && expense.date != null
    ? expense
    : { ...copy, ...expense };

/** What to copy for one trip, and how its two places compare. */
function planTrip(tripId, trip, ownNode) {
  const copies = {};
  const counts = { inTrip: 0, same: 0, toCopy: 0, newerInOwn: 0, onlyInOwn: 0 };

  for (const [uid, node] of Object.entries(trip)) {
    if (!isRecord(node) || !isRecord(node.expenses)) continue;
    for (const [id, expense] of Object.entries(node.expenses)) {
      if (!isRecord(expense)) continue;
      counts.inTrip += 1;
      const copy = ownNode?.[uid]?.[id];
      const newCopy = newCopyOf(expense, copy);
      if (isDeepStrictEqual(copy, newCopy)) {
        counts.same += 1;
      } else if (copy && savedAt(copy) > savedAt(expense)) {
        counts.newerInOwn += 1;
      } else {
        counts.toCopy += 1;
        copies[`expenses/${tripId}/${uid}/${id}`] = newCopy;
      }
    }
  }
  for (const [uid, expenses] of Object.entries(ownNode ?? {})) {
    for (const id of Object.keys(expenses ?? {})) {
      if (!trip[uid]?.expenses?.[id]) counts.onlyInOwn += 1;
    }
  }
  return { copies, counts };
}

function describeTrip(tripId, counts) {
  const parts = [
    `${counts.inTrip} Expenses`,
    `${counts.same} copied before`,
    `${counts.toCopy} to copy`,
  ];
  if (counts.newerInOwn) parts.push(`${counts.newerInOwn} newer in the own node`);
  if (counts.onlyInOwn) parts.push(`${counts.onlyInOwn} only in the own node`);
  return `${tripId}: ${parts.join(", ")}`;
}

/**
 * App versions since #405 write both places, so what is newer in the trip comes
 * from an older one. One exception: a delete of an Expense not copied yet.
 */
function describeOldApps(changes) {
  const since = Date.now() - OLD_APP_DAYS * 24 * 60 * 60 * 1000;
  const recent = changes.filter(([, expense]) => expense && savedAt(expense) > since);
  const deleted = recent.filter(([, expense]) => expense.isDeleted).length;
  const travellers = new Set(recent.map(([dbPath]) => dbPath.split("/")[2]));
  return `Changed in the last ${OLD_APP_DAYS} days by app versions from before #405: ${recent.length} Expenses (${deleted} deleted) of ${travellers.size} Travellers`;
}

async function readBothPlaces(db, tripId) {
  if (!tripId) {
    return [(await db.get("trips")) ?? {}, (await db.get("expenses")) ?? {}];
  }
  const trip = await db.get(`trips/${tripId}`);
  if (!trip) throw new Error(`There is no trip ${tripId}`);
  return [{ [tripId]: trip }, { [tripId]: await db.get(`expenses/${tripId}`) }];
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Each one is looked up again: one bad download must not delete anything. */
async function findDeletedTrips(db, trips, ownNodes) {
  const deleted = [];
  for (const id of Object.keys(ownNodes)) {
    if (trips[id] || !ownNodes[id]) continue;
    if ((await db.get(`trips/${id}`)) === null) deleted.push(id);
  }
  return deleted;
}

/**
 * @param db `get(path)` and `update(multiPathUpdate)` on the whole database
 * @returns {Promise<{copied: number, left: number}>} `left`: changes still to make
 */
async function runBackfill(db, options = {}) {
  const {
    tripId,
    dryRun = false,
    batchSize = 500,
    delayMs = 500,
    log = console.log,
    wait = sleep,
    confirm = async () => true,
  } = options;
  let copied = 0;

  for (let pass = 1; ; pass++) {
    const [trips, ownNodes] = await readBothPlaces(db, tripId);
    const changes = [];
    for (const [id, trip] of Object.entries(trips)) {
      if (!isRecord(trip)) continue;
      const { copies, counts } = planTrip(id, trip, ownNodes[id]);
      changes.push(...Object.entries(copies));
      if (counts.inTrip || counts.onlyInOwn) log(describeTrip(id, counts));
    }
    const toCopy = changes.length;
    for (const id of await findDeletedTrips(db, trips, ownNodes)) {
      changes.push([`expenses/${id}`, null]);
      log(`${id}: deleted, its copies are to be removed`);
    }
    const deletedTrips = changes.length - toCopy;
    log(`Pass ${pass}: ${toCopy} Expenses to copy, ${deletedTrips} deleted trips`);

    if (dryRun) log(describeOldApps(changes));

    const isDone = dryRun || changes.length === 0 || pass > MAX_PASSES;
    if (isDone || (pass === 1 && !(await confirm(toCopy, deletedTrips)))) {
      return { copied, left: changes.length };
    }

    for (let start = 0; start < changes.length; start += batchSize) {
      if (start > 0) await wait(delayMs);
      const batch = changes.slice(start, start + batchSize);
      await db.update(Object.fromEntries(batch));
      copied += batch.filter(([, expense]) => expense !== null).length;
      log(`  written ${start + batch.length}/${changes.length}`);
    }
  }
}

/** The database behind the firebase CLI, as scripts/rtdb-rollout.sh uses it. */
function firebaseCliDatabase(directory) {
  const [command, ...prefix] = (
    process.env.FIREBASE_CLI || "pnpm dlx firebase-tools@15.5.1"
  ).split(" ");
  const run = (...args) => {
    try {
      execFileSync(command, [...prefix, "--project", PROJECT, ...args], {
        stdio: ["ignore", "pipe", "inherit"],
        encoding: "utf8",
      });
    } catch (error) {
      // The CLI says on stdout what went wrong, e.g. that a login is needed.
      throw new Error(`${args[0]} failed: ${String(error.stdout).trim()}`);
    }
  };
  return {
    get: async (dbPath) => {
      const file = path.join(directory, "download.json");
      run("database:get", `/${dbPath}`, "--output", file);
      return JSON.parse(fs.readFileSync(file, "utf8"));
    },
    update: async (update) => {
      const file = path.join(directory, "update.json");
      fs.writeFileSync(file, JSON.stringify(update));
      run("database:update", "/", file, "--force");
    },
  };
}

async function confirmInTerminal(question) {
  const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  // Without an answer (no terminal, Ctrl-D) it is a no.
  const closed = new Promise((resolve) =>
    terminal.once("close", () => resolve(""))
  );
  const answer = await Promise.race([
    terminal.question(`Production: ${question} [y/N] `),
    closed,
  ]);
  terminal.close();
  return /^y$/i.test(answer.trim());
}

function positiveNumber(value, name) {
  const number = Number(value);
  if (!(number > 0)) throw new Error(`${name} must be a number above 0`);
  return number;
}

function readOptions() {
  // Strict: a mistyped --dry-run must not turn into a real run.
  const { values } = parseArgs({
    options: {
      "trip-id": { type: "string" },
      "dry-run": { type: "boolean", default: false },
      "batch-size": { type: "string", default: "500" },
      delay: { type: "string", default: "500" },
    },
  });
  if (values["trip-id"] === "") throw new Error("--trip-id is empty");
  return {
    tripId: values["trip-id"],
    dryRun: values["dry-run"],
    batchSize: positiveNumber(values["batch-size"], "--batch-size"),
    delayMs: positiveNumber(values.delay, "--delay"),
  };
}

/** The production database, through a folder for its downloads. */
function openDatabase() {
  // Holds Travellers' data: readable by this user only, and gone at the end,
  // also after Ctrl-C.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "backfill-expenses-"));
  process.on("exit", () => fs.rmSync(directory, { recursive: true, force: true }));
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => process.exit(1));
  }
  return firebaseCliDatabase(directory);
}

async function main() {
  const options = readOptions();
  const { copied, left } = await runBackfill(openDatabase(), {
    ...options,
    confirm: (toCopy, deletedTrips) =>
      confirmInTerminal(
        `copy ${toCopy} Expenses to their own node and remove the copies of ${deletedTrips} deleted trips?`
      ),
  });
  console.log(
    options.dryRun
      ? `Dry run: nothing was changed, ${left} changes to make.`
      : `Copied ${copied} Expenses, ${left} changes left to make.`
  );
  if (left > 0 && !options.dryRun) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  runBackfill,
  planTrip,
  describeTrip,
  isRecord,
  sleep,
  readOptions,
  openDatabase,
  confirmInTerminal,
};
