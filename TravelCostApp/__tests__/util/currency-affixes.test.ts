import * as Localization from "expo-localization";

import { formatExpenseWithCurrency, getCurrencyAffixes } from "../../util/string";

const useLocale = (languageTag: string) =>
  jest
    .spyOn(Localization, "getLocales")
    .mockReturnValue([{ languageTag }] as never);

describe("getCurrencyAffixes", () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["en-US", "EUR"],
    ["en-US", "USD"],
    ["de-DE", "EUR"],
    ["de-DE", "CHF"],
    ["fr-FR", "VND"],
  ])("matches the app's amounts in %s with %s", (locale, currency) => {
    useLocale(locale);
    const { prefix, suffix } = getCurrencyAffixes(currency);

    expect(prefix + "125" + suffix).toBe(
      formatExpenseWithCurrency(125, currency)
    );
  });

  it("is empty without a currency", () => {
    expect(getCurrencyAffixes(undefined)).toEqual({ prefix: "", suffix: "" });
  });
});
