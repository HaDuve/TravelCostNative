import { i18n } from "../../i18n/i18n";
import { dateLocale } from "../../util/dateTime";

describe("the locale dates are written in", () => {
  const appLanguage = i18n.locale;

  afterEach(() => {
    i18n.locale = appLanguage;
  });

  it("is left to the system for English, so that day and month follow the region", () => {
    i18n.locale = "en";

    expect(dateLocale()).toBeUndefined();
  });

  it.each(["de", "fr", "ru"])("is the app language for %s", (language) => {
    i18n.locale = language;

    expect(dateLocale()).toBe(language);
  });
});
