#!/usr/bin/env node
/**
 * Copies Expenses from the Trip node (`trips/<tripId>/<uid>/expenses`) to their
 * own node (`expenses/<tripId>/<uid>`), see docs/rtdb-rules.md, "Expenses in
 * two places" (#405).
 *
 * Records are copied as they are, with `serverTimestamp`, `editedTimestamp`,
 * soft-delete and Paid back state. Only writes below `expenses`, never below
 * `trips`. A copy that is newer than the one in the trip is kept. Safe to
 * re-run: a second run only copies what app versions from before #405 have
 * changed since.
 *
 * Runs through the firebase CLI (`firebase login` first):
 *   node scripts/backfill-expenses.js --dry-run
 *   node scripts/backfill-expenses.js --trip-id <tripId> --dry-run
 *   node scripts/backfill-expenses.js --trip-id <tripId>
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

const isRecord = (value) => !!value && typeof value === "object";

/** As in util/expense-places.ts: decides which version is the newest. */
const savedAt = (expense) =>
  expense.serverTimestamp || Number(expense.editedTimestamp) || 0;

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
      if (isDeepStrictEqual(copy, expense)) {
        counts.same += 1;
      } else if (copy && savedAt(copy) > savedAt(expense)) {
        counts.newerInOwn += 1;
      } else {
        counts.toCopy += 1;
        copies[`expenses/${tripId}/${uid}/${id}`] = expense;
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

async function readBothPlaces(db, tripId) {
  if (!tripId) {
    return [(await db.get("trips")) ?? {}, (await db.get("expenses")) ?? {}];
  }
  const trip = await db.get(`trips/${tripId}`);
  if (!trip) throw new Error(`There is no trip ${tripId}`);
  return [{ [tripId]: trip }, { [tripId]: await db.get(`expenses/${tripId}`) }];
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param db `get(path)` and `update(multiPathUpdate)` on the whole database
 * @returns {Promise<{copied: number, left: number}>} `left` still differ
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
    const copies = [];
    for (const [id, trip] of Object.entries(trips)) {
      if (!isRecord(trip)) continue;
      const plan = planTrip(id, trip, ownNodes[id]);
      copies.push(...Object.entries(plan.copies));
      const { inTrip, onlyInOwn } = plan.counts;
      if (inTrip || onlyInOwn) log(describeTrip(id, plan.counts));
    }
    // Deleted by an app version from before #405, which leaves the copy.
    const deletedTrips = Object.keys(ownNodes).filter((id) => !trips[id]);
    if (deletedTrips.length) {
      log(`Trips that only exist in the own node: ${deletedTrips.join(", ")}`);
    }
    log(`Pass ${pass}: ${copies.length} Expenses to copy`);

    const isDone = dryRun || copies.length === 0 || pass > MAX_PASSES;
    if (isDone || (pass === 1 && !(await confirm(copies.length)))) {
      return { copied, left: copies.length };
    }

    for (let start = 0; start < copies.length; start += batchSize) {
      if (start > 0) await wait(delayMs);
      const batch = copies.slice(start, start + batchSize);
      await db.update(Object.fromEntries(batch));
      copied += batch.length;
      log(`  copied ${start + batch.length}/${copies.length}`);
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

async function confirmInTerminal(count) {
  const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  // Without an answer (no terminal, Ctrl-D) it is a no.
  const closed = new Promise((resolve) =>
    terminal.once("close", () => resolve(""))
  );
  const answer = await Promise.race([
    terminal.question(
      `Copy ${count} Expenses to their own node in production? [y/N] `
    ),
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

async function main() {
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

  // Holds Travellers' data while it runs: readable by this user only.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "backfill-expenses-"));
  try {
    const { copied, left } = await runBackfill(firebaseCliDatabase(directory), {
      tripId: values["trip-id"],
      dryRun: values["dry-run"],
      batchSize: positiveNumber(values["batch-size"], "--batch-size"),
      delayMs: positiveNumber(values.delay, "--delay"),
      confirm: confirmInTerminal,
    });
    console.log(
      values["dry-run"]
        ? `Dry run: nothing was changed, ${left} Expenses to copy.`
        : `Copied ${copied} Expenses, ${left} left to copy.`
    );
    if (left > 0 && !values["dry-run"]) process.exitCode = 1;
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { runBackfill };
