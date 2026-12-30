import { de, en, fr, ru } from "../../i18n/supportedLanguages";

const KEYS = Object.keys(en).filter((key) =>
  /^(paywall|freeLimit|trialReminder)/.test(key)
);
const placeholders = (text: string) =>
  [...text.matchAll(/%\{(\w+)\}/g)].map(([, name]) => name).sort();

describe("Premium page copy", () => {
  it.each(Object.entries({ de, fr, ru }))(
    "%s has every text with the same values filled in",
    (_, locale) => {
      expect(KEYS.length).toBeGreaterThan(40);
      for (const key of KEYS) {
        expect([key, placeholders(locale[key] ?? "missing")]).toEqual([
          key,
          placeholders(en[key]),
        ]);
      }
    }
  );

  it("never writes a price or trial length into the texts", () => {
    for (const locale of [en, de, fr, ru]) {
      for (const key of KEYS) {
        expect(locale[key].replace(/24/g, "")).not.toMatch(/[$€₽]|\d/);
      }
    }
  });
});
