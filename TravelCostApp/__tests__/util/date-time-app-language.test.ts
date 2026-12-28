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

    expect(_toDayMonthString(evening)).toBe("06. Oktober");
    expect(_toMonthString(evening)).toBe("Oktober");
    expect(_toShortFormat(evening)).toBe("06. Okt. 2026");
  });

  it("keeps the region's day and month order in English", () => {
    i18n.locale = "en";

    expect(_toDayMonthString(evening)).toBe(
      evening.toLocaleString({ month: "long", day: "2-digit" }),
    );
    expect(_toShortFormat(evening)).toContain("Oct");
  });
});
