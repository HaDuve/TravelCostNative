import { de, en, fr, ru } from "../../i18n/supportedLanguages";

const LOCALES = Object.entries({ en, de, fr, ru });

// Asked when an Expense gets a span of days, and noted below its Date row.
const RANGED_KEYS = [
  "rangedAskTitle",
  "rangedAskTitlePlain",
  "rangedAskText",
  "rangedAskTextPlain",
  "rangedPerDay",
  "rangedInTotal",
  "rangedPerDayText",
  "rangedInTotalText",
  "rangedPerDayPlain",
  "rangedInTotalPlain",
];

const LOGIN_KEYS = ["loginWrongCredentialsText", "loginFailedText"];

/** The %{names} a text is filled with, in order of appearance. */
const placeholders = (text: string) =>
  [...text.matchAll(/%\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("copy of the expense form and the login", () => {
  it.each(LOCALES)("is complete in %s", (_name, locale) => {
    const missing = [...RANGED_KEYS, ...LOGIN_KEYS].filter(
      (key) => !locale[key],
    );
    expect(missing).toEqual([]);
  });

  it.each(LOCALES)(
    "fills the sentences about a span of days with the same numbers in %s",
    (_name, locale) => {
      for (const key of RANGED_KEYS) {
        expect([key, placeholders(locale[key])]).toEqual([
          key,
          placeholders(en[key]),
        ]);
      }
    },
  );

  it.each(LOCALES)(
    "writes those sentences without doubled spaces or dots in %s",
    (_name, locale) => {
      for (const key of RANGED_KEYS) {
        expect(locale[key]).not.toMatch(/ {2}|\.\.|^\s|\s$/);
      }
    },
  );

  it.each(LOCALES)(
    "does not offer to delete when unsaved changes can be dropped in %s",
    (_name, locale) => {
      // "Delete" on a form that holds an Expense reads as deleting the Expense.
      expect(locale.discard).toBeTruthy();
      expect(locale.discard).not.toBe(locale.delete);
    },
  );

  it("speaks to the Traveller as the rest of the German app does", () => {
    expect(de.unsavedChangesMessage).not.toMatch(/\bSie\b|\bIhre?n?\b/);
  });

  it("names the tab the price check is on", () => {
    for (const [, locale] of LOCALES) {
      expect(locale.settingsAskAiHint).not.toMatch(/Profil|профил/i);
      expect(locale.settingsAskAiHint).toContain(locale.budgetsTab);
    }
  });

  it("puts a space that does not break before ? and ! in French", () => {
    const glued = Object.entries(fr).filter(
      ([, text]) =>
        typeof text === "string" &&
        // a mark after a letter, not inside a link or a placeholder
        /[A-Za-zÀ-ÿ][?!](\s|$)/.test(text),
    );
    expect(glued.map(([key]) => key)).toEqual([]);
  });

  it("counts selected Expenses in French without a plural that is wrong for one", () => {
    expect(fr.selectedCount).not.toMatch(/sélectionnées/);
  });
});

describe("the hint in the field of the local price dialog", () => {
  it.each(LOCALES)("fits the field of a phone in %s", (_name, locale) => {
    // "z.B. Kaffee, Coworking Space, Wohnu…" was cut at 36 letters.
    expect(locale.getLocalPricePlaceholder.length).toBeLessThanOrEqual(30);
  });
});

describe("names of the tabs", () => {
  const TAB_KEYS = [
    "expensesTab",
    "overviewTab",
    "finderTab",
    "balancesTab",
    "budgetsTab",
  ];

  it.each(LOCALES)(
    "are short enough for five tabs on a phone in %s",
    (_name, locale) => {
      // "Vue d'ensemble" (14 letters) lost its end on every screen.
      const long = TAB_KEYS.filter((key) => locale[key].length > 11);
      expect(long).toEqual([]);
    },
  );
});
