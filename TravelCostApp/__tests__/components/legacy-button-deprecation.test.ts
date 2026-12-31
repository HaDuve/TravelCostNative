import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";

const appRoot = join(__dirname, "../..");

/** The buttons that ActionRow replaced. They are deleted and must not come back. */
const LEGACY_IMPORT_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  {
    name: "GradientButton",
    pattern: /from\s+["'][^"']*\/GradientButton["']/,
  },
  {
    name: "FlatButton",
    pattern: /from\s+["'][^"']*\/FlatButton["']/,
  },
  {
    name: "Button",
    pattern: /from\s+["'][^"']*(?:\/UI\/Button|\.\/Button)["']/,
  },
];

function walkSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === "node_modules" || entry === "__tests__") continue;
    if (statSync(full).isDirectory()) {
      walkSourceFiles(full, acc);
    } else if (/\.(tsx?|jsx?)$/.test(entry)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("legacy buttons", () => {
  it("are imported nowhere in the app", () => {
    const offenders: string[] = [];

    for (const file of walkSourceFiles(appRoot)) {
      const src = readFileSync(file, "utf8");
      for (const { name, pattern } of LEGACY_IMPORT_PATTERNS) {
        if (pattern.test(src)) {
          offenders.push(`${relative(appRoot, file)} (${name})`);
          break;
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it.each([
    "components/UI/GradientButton.tsx",
    "components/UI/FlatButton.tsx",
    "components/UI/Button.tsx",
  ])("%s is gone: ActionRow is the app's button", (relPath) => {
    expect(existsSync(join(appRoot, relPath))).toBe(false);
  });
});
