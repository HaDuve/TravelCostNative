const mockStore = new Map<string, unknown>();
jest.mock("../../store/mmkv", () => ({
  getMMKVObject: (key: string) => mockStore.get(key) ?? null,
  setMMKVObject: (key: string, value: unknown) => mockStore.set(key, value),
}));

import {
  countAddedExpense,
  isFirstExpensesOfferDue,
  markFirstExpensesOfferShown,
} from "../../util/first-expenses-offer";

it("introduces Premium after the third added Expense, once", () => {
  countAddedExpense();
  countAddedExpense();
  expect(isFirstExpensesOfferDue()).toBe(false);

  countAddedExpense();
  expect(isFirstExpensesOfferDue()).toBe(true);

  markFirstExpensesOfferShown();
  for (let i = 0; i < 5; i++) countAddedExpense();
  expect(isFirstExpensesOfferDue()).toBe(false);
});
