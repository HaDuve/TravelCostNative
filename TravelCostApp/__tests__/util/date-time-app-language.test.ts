import { DateTime } from "luxon";
import { i18n } from "../../i18n/i18n";
import {
  _toDayMonthString,
  _toMonthString,
  _toShortFormat,
  _toShortSpan,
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

  describe("a span of days", () => {
    const on = (iso: string) => DateTime.fromISO(iso, { locale: "en-US" });

    it("says the year once when both days are in it", () => {
      i18n.locale = "en";
      expect(_toShortSpan(on("2027-01-03"), on("2027-01-12"))).toBe(
        "Jan 3 – Jan 12, 2027",
      );

      i18n.locale = "de";
      expect(_toShortSpan(on("2027-01-03"), on("2027-01-12"))).toBe(
        "3. Jan. – 12. Jan. 2027",
      );
    });

    it("says both years over New Year", () => {
      i18n.locale = "de";

      // 29 letters: the longest a row of a form has to hold
      expect(_toShortSpan(on("2026-12-30"), on("2027-01-12"))).toBe(
        "30. Dez. 2026 – 12. Jan. 2027",
      );
    });

    it("is written in the app language in French and Russian too", () => {
      i18n.locale = "fr";
      expect(_toShortSpan(on("2027-03-03"), on("2027-03-12"))).toBe(
        "3 mars – 12 mars 2027",
      );

      i18n.locale = "ru";
      expect(_toShortSpan(on("2027-03-03"), on("2027-03-12"))).toMatch(
        /^3 мар\S* – 12 мар\S* 2027/,
      );
    });
  });

  it("writes a day before the tenth as it is said, without a zero in front", () => {
    i18n.locale = "en";

    expect(_toShortFormat(evening)).toMatch(/\b6\b/);
    expect(_toShortFormat(evening)).not.toContain("06");
    expect(_toDayMonthString(evening)).not.toContain("06");
  });
});
