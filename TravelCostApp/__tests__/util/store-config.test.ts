import config from "../../store.config.json";

/** The repository is public, and the App Store sells only what the app really locks. */
describe("store.config.json", () => {
  const info = config.apple.info as Record<
    string,
    { description: string; keywords: string[]; promoText?: string }
  >;

  it("holds no App Review contact or login (eas leaves the ones in App Store Connect alone)", () => {
    expect(config.apple).not.toHaveProperty("review");
    expect(JSON.stringify(config)).not.toMatch(/demoPassword|demoUsername|"phone"/);
  });

  it.each([
    ["en-US", "PREMIUM NOMAD\n• Unlimited budgets and expenses\n• Your own categories\n\n"],
    ["de-DE", "PREMIUM NOMADE\n• Unbegrenzt Budgets und Ausgaben\n• Eigene Kategorien\n\n"],
    ["fr-FR", "Premium :\nBudgets et dépenses illimités\nTes propres catégories de dépenses\n\n"],
    ["ru", "Premium:\nНеограниченное число бюджетов и расходов\nСобственные категории расходов\n\n"],
  ])("names exactly two Premium features in %s", (locale, premium) => {
    expect(info[locale].description).toContain(premium);
  });

  it("stays within Apple's text limits", () => {
    for (const text of Object.values(info)) {
      expect(text.description.length).toBeLessThanOrEqual(4000);
      expect(text.keywords.join(",").length).toBeLessThanOrEqual(100);
      expect((text.promoText ?? "").length).toBeLessThanOrEqual(170);
    }
  });
});
