import {
  currentPeriodStart,
  expensesOfPeriod,
  isSamePeriodStart,
  periodCardLabel,
} from "../../util/period-cards";
import { processTitleStringFilteredPiecharts } from "../../util/string";

describe("period cards", () => {
  // Wednesday
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 30, 12));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ["day", new Date(2026, 11, 30)],
    ["week", new Date(2026, 11, 28)],
    ["month", new Date(2026, 11, 1)],
    ["year", new Date(2026, 0, 1)],
  ])("starts the running %s on its first day", (periodName, start) => {
    expect(isSamePeriodStart(currentPeriodStart(periodName), start)).toBe(true);
  });

  it("has no running period for the total", () => {
    expect(currentPeriodStart("total")).toBeNull();
  });

  it.each([
    ["day", new Date(2026, 11, 30), "Today"],
    ["day", new Date(2026, 11, 29), "Yesterday"],
    ["day", new Date(2026, 11, 25), "December 25"],
    ["week", new Date(2026, 11, 28), "This week"],
    ["week", new Date(2026, 11, 21), "Last week"],
    ["week", new Date(2026, 11, 14), "Dec 14 – Dec 20"],
    ["month", new Date(2026, 7, 1), "August 2026"],
    ["year", new Date(2025, 0, 1), "2025"],
    ["total", new Date(2025, 0, 1), "2025"],
  ])("names a %s card", (periodName, start, label) => {
    expect(periodCardLabel(periodName, start)).toBe(label);
  });

  it("never changes the picked date", () => {
    const start = new Date(2026, 11, 23);
    const ctx = {
      getSpecificWeekExpenses: (date: Date) => {
        date.setDate(1);
        return [];
      },
    };

    expensesOfPeriod(ctx as any, "week", start);

    expect(start.getDate()).toBe(23);
  });
});

describe("title of a breakdown row", () => {
  const title = (periodName: string) =>
    processTitleStringFilteredPiecharts(periodName, "EUR", {
      item: { sumCat: 5 },
    });

  it("translates the running period", () => {
    expect(title("month")).toBe("This month · €5");
  });

  it("names the whole Trip as the period switch does, not by its key", () => {
    expect(title("total")).toBe("Total · €5");
    expect(title("all")).toBe("Total · €5");
  });

  it.each(["Yesterday · €9", "Yesterday ·", "Yesterday"])(
    "keeps the name in %p",
    (name) => {
      expect(title(name)).toBe("Yesterday · €5");
    },
  );

  it("keeps a span of days whole", () => {
    expect(title("Dec 14 – Dec 20 · €40")).toBe("Dec 14 – Dec 20 · €5");
    expect(title("Dec 14 – Dec 20")).toBe("Dec 14 – Dec 20 · €5");
  });
});
