import { EXPENSES_LOAD_TIMEOUT } from "../../confAppConstants";

describe("how long the Expense list waits before it fades in", () => {
  const START = new Date(2026, 11, 31, 9, 0, 0).getTime();
  let listEnterDelay: (now?: number) => number;

  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(START);
    jest.isolateModules(() => {
      ({ listEnterDelay } = require("../../util/list-enter-delay"));
    });
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it("gives the Trip time to load on a cold start", () => {
    expect(listEnterDelay(START)).toBe(EXPENSES_LOAD_TIMEOUT);
    expect(listEnterDelay(START + 400)).toBe(EXPENSES_LOAD_TIMEOUT - 400);
  });

  it("does not wait once the app is up: the first Expense of a Trip shows at once", () => {
    expect(listEnterDelay(START + EXPENSES_LOAD_TIMEOUT)).toBe(0);
    expect(listEnterDelay(START + 5 * 60 * 1000)).toBe(0);
  });
});
