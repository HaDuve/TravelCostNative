import { axisTicks } from "../../util/chart-scale";

describe("axisTicks", () => {
  it("counts in round steps up to the highest value", () => {
    expect(axisTicks(100)).toEqual([0, 50, 100]);
    expect(axisTicks(60)).toEqual([0, 20, 40, 60]);
    expect(axisTicks(3)).toEqual([0, 1, 2, 3]);
  });

  it("ends on the first round number above a value between two steps", () => {
    expect(axisTicks(954)).toEqual([0, 500, 1000]);
    expect(axisTicks(1234)).toEqual([0, 500, 1000, 1500]);
    expect(axisTicks(12)).toEqual([0, 5, 10, 15]);
  });

  it("steps by 25 and 250, which are whole numbers", () => {
    expect(axisTicks(75)).toEqual([0, 25, 50, 75]);
    expect(axisTicks(750)).toEqual([0, 250, 500, 750]);
  });

  it("does not step by 2.5, which would need a decimal", () => {
    expect(axisTicks(7.5)).toEqual([0, 5, 10]);
  });

  it("has no rounding errors in small amounts", () => {
    expect(axisTicks(0.3)).toEqual([0, 0.1, 0.2, 0.3]);
    expect(axisTicks(0.9)).toEqual([0, 0.5, 1]);
    expect(axisTicks(0.05)).toEqual([0, 0.02, 0.04, 0.06]);
  });

  it("gives an empty chart an axis all the same", () => {
    expect(axisTicks(0)).toEqual([0, 1]);
    expect(axisTicks(-20)).toEqual([0, 1]);
    expect(axisTicks(Number.NaN)).toEqual([0, 1]);
    expect(axisTicks(Number.POSITIVE_INFINITY)).toEqual([0, 1]);
  });

  it("takes more steps when asked for more", () => {
    expect(axisTicks(100, 5)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(axisTicks(100, 0)).toEqual([0, 100]);
  });

  it("draws three or four evenly spaced lines for any amount, the last one at or above it", () => {
    const amounts: number[] = [];
    for (let exponent = -2; exponent <= 7; exponent++) {
      for (let digits = 100; digits < 1000; digits += 7) {
        amounts.push(Number((digits * 10 ** (exponent - 2)).toPrecision(6)));
      }
    }

    for (const amount of amounts) {
      const ticks = axisTicks(amount);
      const step = ticks[1];

      expect(ticks[0]).toBe(0);
      expect(ticks.length).toBeGreaterThanOrEqual(3);
      expect(ticks.length).toBeLessThanOrEqual(4);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(amount);
      // no line more than needed
      expect(ticks[ticks.length - 2]).toBeLessThan(amount);
      ticks.forEach((tick, index) => {
        expect(tick).toBeCloseTo(index * step, 6);
      });
    }
  });
});
