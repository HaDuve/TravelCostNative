import * as languages from "../../i18n/supportedLanguages";

describe("scroll to top button copy", () => {
  it.each([
    ["en", "Scroll to top"],
    ["de", "Nach oben"],
    ["fr", "Revenir en haut"],
    ["ru", "Наверх"],
  ])("is translated (%s)", (language, copy) => {
    expect((languages as any)[language].scrollToTop).toBe(copy);
  });
});
