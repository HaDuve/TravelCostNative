import { groupExpenses } from "../../util/expense-breakdown";
import type { ExpenseData } from "../../util/expense";
import { makeExpense } from "../fixtures/expense";

const byCategory = (expense: ExpenseData) => [expense.category];
const byNomadOfTheSplit = (expense: ExpenseData) =>
  (expense.splitList ?? []).map((split) => split.userName);

describe("groupExpenses", () => {
  it("has no groups without Expenses", () => {
    expect(groupExpenses([], byCategory)).toEqual([]);
    expect(groupExpenses(null, byCategory)).toEqual([]);
    expect(groupExpenses(undefined, byCategory)).toEqual([]);
  });

  it("adds up the Expenses of a group", () => {
    const groups = groupExpenses(
      [
        makeExpense({ id: "e1", category: "food", calcAmount: 12.5 }),
        makeExpense({ id: "e2", category: "food", calcAmount: 30 }),
      ],
      byCategory,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("food");
    expect(groups[0].sum).toBeCloseTo(42.5);
    expect(groups[0].expenses.map((expense) => expense.id)).toEqual([
      "e1",
      "e2",
    ]);
  });

  it("ranks the groups by their sum, largest first", () => {
    const groups = groupExpenses(
      [
        makeExpense({ id: "e1", category: "food", calcAmount: 20 }),
        makeExpense({ id: "e2", category: "accomodation", calcAmount: 300 }),
        makeExpense({ id: "e3", category: "national-travel", calcAmount: 45 }),
        makeExpense({ id: "e4", category: "food", calcAmount: 40 }),
      ],
      byCategory,
    );

    expect(groups.map((group) => [group.key, group.sum])).toEqual([
      ["accomodation", 300],
      ["food", 60],
      ["national-travel", 45],
    ]);
  });

  it("counts a Special expense in the sum of its group", () => {
    const groups = groupExpenses(
      [
        makeExpense({ id: "e1", category: "food", calcAmount: 20 }),
        makeExpense({
          id: "e2",
          category: "international-travel",
          calcAmount: 640,
          isSpecialExpense: true,
        }),
      ],
      byCategory,
    );

    expect(groups.map((group) => [group.key, group.sum])).toEqual([
      ["international-travel", 640],
      ["food", 20],
    ]);
  });

  it("skips the empty rows that the Expenses list scrolls on", () => {
    const groups = groupExpenses(
      [
        makeExpense({ id: "e1", category: "food", calcAmount: 20 }),
        makeExpense({ id: "shadow1", category: "food", calcAmount: 999 }),
      ],
      byCategory,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].sum).toBe(20);
    expect(groups[0].expenses).toHaveLength(1);
  });

  it("puts an Expense into every group it belongs to: once for every Nomad of its Split", () => {
    const shared = makeExpense({
      id: "e1",
      calcAmount: 100,
      splitList: [
        { userName: "Alice", amount: 60 },
        { userName: "Bob", amount: 40 },
      ],
    });
    const own = makeExpense({
      id: "e2",
      calcAmount: 30,
      splitList: [{ userName: "Bob", amount: 30 }],
    });

    const groups = groupExpenses([shared, own], byNomadOfTheSplit);

    expect(groups.map((group) => group.key)).toEqual(["Bob", "Alice"]);
    expect(groups[0].expenses).toEqual([shared, own]);
    expect(groups[1].expenses).toEqual([shared]);
  });

  it("leaves out an Expense that belongs to no group", () => {
    const groups = groupExpenses(
      [makeExpense({ id: "e1", splitList: [] })],
      byNomadOfTheSplit,
    );

    expect(groups).toEqual([]);
  });

  it("takes the sum of a group from the caller, who gets the key of the group", () => {
    const shareOf = jest.fn((expenses: ExpenseData[], nomad: string) =>
      expenses.reduce(
        (sum, expense) =>
          sum +
          (expense.splitList ?? [])
            .filter((split) => split.userName === nomad)
            .reduce((share, split) => share + Number(split.amount), 0),
        0,
      ),
    );

    const groups = groupExpenses(
      [
        makeExpense({
          id: "e1",
          calcAmount: 100,
          splitList: [
            { userName: "Alice", amount: 75 },
            { userName: "Bob", amount: 25 },
          ],
        }),
      ],
      byNomadOfTheSplit,
      shareOf,
    );

    expect(groups.map((group) => [group.key, group.sum])).toEqual([
      ["Alice", 75],
      ["Bob", 25],
    ]);
    expect(shareOf).toHaveBeenCalledWith(expect.any(Array), "Alice");
    expect(shareOf).toHaveBeenCalledWith(expect.any(Array), "Bob");
  });

  it("counts a sum that is no number as nothing", () => {
    const groups = groupExpenses(
      [makeExpense({ id: "e1", category: "food" })],
      byCategory,
      () => Number.NaN,
    );

    expect(groups[0].sum).toBe(0);
  });
});
