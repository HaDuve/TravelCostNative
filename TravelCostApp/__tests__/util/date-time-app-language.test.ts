import { DateTime } from "luxon";
import { i18n } from "../../i18n/i18n";
import {
  _toDayMonthString,
  _toMonthString,
  _toShortFormat,
} from "../../util/dateTime";

const evening = DateTime.fromISO("2026-10-06T20:12:00", { locale: "en-DE" });

describe("dates follow the app language", () => {
  const before = i18n.locale;
  afterEach(() => {
    i18n.locale = before;
  });

  it("writes German months in the German app, whatever the system locale says", () => {
    i18n.locale = "de";

    expect(_toDayMonthString(evening)).toBe("6. Oktober");
    expect(_toMonthString(evening)).toBe("Oktober");
    expect(_toShortFormat(evening)).toBe("6. Okt. 2026");
  });

  it("keeps the region's day and month order in English", () => {
    i18n.locale = "en";

    expect(_toDayMonthString(evening)).toBe(
      evening.toLocaleString({ month: "long", day: "numeric" }),
    );
    expect(_toShortFormat(evening)).toContain("Oct");
  });

  it("writes a day before the tenth as it is said, without a zero in front", () => {
    i18n.locale = "en";

    expect(_toShortFormat(evening)).toMatch(/\b6\b/);
    expect(_toShortFormat(evening)).not.toContain("06");
    expect(_toDayMonthString(evening)).not.toContain("06");
  });
});
