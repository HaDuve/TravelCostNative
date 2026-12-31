import React, { useContext } from "react";
import { act, render } from "@testing-library/react-native";

import ExpensesContextProvider, {
  ExpensesContext,
  type ExpenseContextType,
} from "../../store/expenses-context";
import { reportSavedExpense } from "../../util/saved-expenses";
import { makeExpense } from "../fixtures/expense";

jest.mock("../../store/mmkv", () => ({
  ...jest.requireActual("../../store/mmkv-keys"),
  getMMKVObject: () => null,
  setMMKVObject: () => undefined,
}));

const EDITED_AT = 1_700_000_000_000;
const SAVED_AT = 1_700_000_005_000;

describe("the ledger takes over the database's time for a saved Expense", () => {
  let ctx: ExpenseContextType;
  function Probe() {
    ctx = useContext(ExpensesContext);
    return null;
  }
  const taxi = (id: string) =>
    makeExpense({ id, editedTimestamp: EDITED_AT });
  const timeOf = (id: string) =>
    ctx.expenses.find((e) => e.id === id)?.serverTimestamp;
  const saved = { editedTimestamp: EDITED_AT, serverTimestamp: SAVED_AT };

  beforeEach(async () => {
    render(
      <ExpensesContextProvider>
        <Probe />
      </ExpensesContextProvider>
    );
    await act(async () => undefined);
  });

  it("when the Expense is already in the ledger", () => {
    act(() => ctx.addExpense(taxi("t1")));
    act(() => reportSavedExpense("t1", saved));
    expect(timeOf("t1")).toBe(SAVED_AT);
  });

  it("when a new Expense is saved before it is added to the ledger", () => {
    act(() => reportSavedExpense("t2", saved));
    act(() => ctx.addExpense(taxi("t2")));
    expect(timeOf("t2")).toBe(SAVED_AT);
  });

  it("when undone deletes are saved before the ledger shows them", () => {
    const undone = { isDeleted: false, serverTimestamp: SAVED_AT };
    act(() => {
      for (const id of ["t3", "t4"]) {
        ctx.addExpense(taxi(id));
        ctx.deleteExpense(id);
      }
    });
    act(() => {
      reportSavedExpense("t3", undone);
      reportSavedExpense("t4", undone);
    });
    act(() => ctx.restoreExpenses(["t3", "t4"]));
    expect([timeOf("t3"), timeOf("t4")]).toEqual([SAVED_AT, SAVED_AT]);
  });

  it("but not from an answer without a time", () => {
    act(() => ctx.addExpense(taxi("t5")));
    act(() => reportSavedExpense("t5", null));
    expect(timeOf("t5")).toBeUndefined();
  });
});
