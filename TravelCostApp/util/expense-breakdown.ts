import { isShadowExpense } from "../components/ExpensesOutput/ExpenseListUtil";
import type { ExpenseData } from "./expense";
import { getExpensesSum } from "./expense";

export type ExpenseGroup = {
  key: string;
  sum: number;
  expenses: ExpenseData[];
};

/**
 * Sorts Expenses into groups and ranks the groups, largest sum first. An
 * Expense can stand in several groups: once for every Nomad it is split
 * between.
 */
export function groupExpenses(
  expenses: ExpenseData[] | null | undefined,
  keysOf: (expense: ExpenseData) => string[],
  // Not getExpensesSum itself: its second argument hides Special expenses.
  sumOf: (expenses: ExpenseData[], key: string) => number = (group) =>
    getExpensesSum(group),
): ExpenseGroup[] {
  if (!expenses || expenses.length === 0) return [];

  const groups = new Map<string, ExpenseData[]>();
  for (const expense of expenses) {
    if (isShadowExpense(expense)) continue;
    for (const key of keysOf(expense)) {
      const group = groups.get(key);
      if (group) group.push(expense);
      else groups.set(key, [expense]);
    }
  }

  return Array.from(groups.entries())
    .map(([key, group]) => ({
      key,
      sum: Number(sumOf(group, key)) || 0,
      expenses: group,
    }))
    .sort((a, b) => b.sum - a.sum);
}
