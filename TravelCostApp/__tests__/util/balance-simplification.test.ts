import { areSplitListsEqual, simplifySplits } from "../../util/split";

describe("Balance simplification (simplifySplits)", () => {
  it("reduces open Balance lines while preserving net amounts owed", () => {
    const openBalances = [
      { userName: "Bob", whoPaid: "Alice", amount: 50 },
      { userName: "Alice", whoPaid: "Bob", amount: 30 },
    ];

    const simplified = simplifySplits(openBalances);

    expect(simplified.length).toBeLessThan(openBalances.length);
    expect(simplified).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userName: "Bob",
          whoPaid: "Alice",
          amount: "20.00",
        }),
      ])
    );
  });

  it("preserves both payments when floating-point arithmetic would leave a residual", () => {
    const simplified = simplifySplits([
      { userName: "Alice", whoPaid: "Bob", amount: 75.52 },
      { userName: "Alice", whoPaid: "Carol", amount: 18.66 },
    ]);

    expect(simplified).toHaveLength(2);
    expect(simplified).toEqual(
      expect.arrayContaining([
        { userName: "Alice", whoPaid: "Bob", amount: "75.52" },
        { userName: "Alice", whoPaid: "Carol", amount: "18.66" },
      ])
    );
  });
});

describe("Balance simplification: input order (#435/#436 follow-up)", () => {
  const aliceBob = { userName: "Alice", whoPaid: "Bob", amount: 10 };
  const bobCarol = { userName: "Bob", whoPaid: "Carol", amount: 10 };
  const payment = { userName: "Alice", whoPaid: "Carol", amount: "10.00" };

  it("a chain of Balances simplifies to one payment when Alice->Bob is listed first", () => {
    expect(simplifySplits([aliceBob, bobCarol])).toEqual([payment]);
  });

  it("gives the same result when Bob->Carol is listed first (no zero-amount rows)", () => {
    expect(simplifySplits([bobCarol, aliceBob])).toEqual([payment]);
  });

  it("returns no payments when all Balances cancel out", () => {
    const carolAlice = { userName: "Carol", whoPaid: "Alice", amount: 10 };
    expect(simplifySplits([aliceBob, bobCarol, carolAlice])).toEqual([]);
  });

  it("breaks ties consistently without reordering the open Balances", () => {
    const aliceCarol = { userName: "Alice", whoPaid: "Carol", amount: 10 };
    const carolDana = { userName: "Carol", whoPaid: "Dana", amount: 10 };
    const balances = [bobCarol, aliceCarol, carolDana];

    expect(simplifySplits(balances)).toEqual(
      simplifySplits([aliceCarol, bobCarol, carolDana])
    );
    expect(balances).toEqual([bobCarol, aliceCarol, carolDana]);
  });

  it("adds repeated Balances without leaving a fractional cent", () => {
    const balances = [
      { ...aliceBob, amount: 0.1 },
      { ...aliceBob, amount: 0.2 },
      { ...bobCarol, amount: 0.3 },
    ];
    expect(simplifySplits(balances)).toEqual([{ ...payment, amount: "0.30" }]);
  });

  it("does not offer Simplify when only the row order changes", () => {
    const other = { userName: "Bob", whoPaid: "Dana", amount: "5.00" };
    const balances = [other, payment];
    expect(areSplitListsEqual(balances, [payment, other])).toBe(true);
    expect(balances).toEqual([other, payment]);
    expect(areSplitListsEqual(balances, [payment, payment])).toBe(false);
  });
});
