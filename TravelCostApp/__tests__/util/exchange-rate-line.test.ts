jest.mock("expo-localization", () => ({
  getLocales: () => [{ languageTag: "en-US", languageCode: "en" }],
}));

import { exchangeRateLine } from "../../util/exchange-rate-line";

describe("exchangeRateLine", () => {
  it("shows what one unit of the Trip currency is worth", () => {
    expect(exchangeRateLine("EUR", "USD", 1.0832)).toBe("€1 = $1.08");
  });

  it("takes a larger amount of a weak currency, so the result is not zero", () => {
    expect(exchangeRateLine("VND", "EUR", 0.000036)).toBe("₫10,000 = €0.36");
  });
});
