import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
} from "react";
import {
  getDateMinusDays,
  getDatePlusDays,
  getPreviousMondayDate,
} from "../util/date";
import PropTypes from "prop-types";
import { ExpenseData } from "../util/expense";
import uniqBy from "lodash.uniqby";
import {
  latestSaveOf,
  setSavedExpenseListener,
  type SavedExpense,
} from "../util/saved-expenses";
import { toServerTime } from "../util/server-clock";
import { getMMKVObject, MMKV_KEYS, setMMKVObject } from "./mmkv";
export enum RangeString {
  day = "day",
  week = "week",
  month = "month",
  year = "year",
  total = "total",
}

export type ExpenseContextType = {
  expenses: Array<ExpenseData>;
  // Sync loading state
  isSyncing: boolean;
  addExpense: (expense: ExpenseData, id?: string) => void;
  setExpenses: (expenses: Array<ExpenseData>) => void;
  mergeExpenses: (newExpenses: Array<ExpenseData>) => void;
  deleteExpense: (id: string) => void;
  restoreExpense: (id: string) => void;
  restoreExpenses: (ids: string[]) => void;
  updateExpense: (id: string, expense: ExpenseData) => void;
  updateExpenseId: (oldId: string, newId: string) => void;
  getRecentExpenses: (rangestring: RangeString) => Array<ExpenseData>;
  getYearlyExpenses: (yearsBack: number) => {
    firstDay: Date;
    lastDay: Date;
    yearlyExpenses: Array<ExpenseData>;
  };
  getMonthlyExpenses: (monthsBack: number) => {
    firstDay: Date;
    lastDay: Date;
    monthlyExpenses: Array<ExpenseData>;
  };
  getWeeklyExpenses: (weeksBack: number) => {
    firstDay: Date;
    lastDay: Date;
    weeklyExpenses: Array<ExpenseData>;
  };
  getDailyExpenses: (daysBack: number) => Array<ExpenseData>;
  getSpecificDayExpenses: (date: Date) => Array<ExpenseData>;
  getSpecificWeekExpenses: (date: Date) => Array<ExpenseData>;
  getSpecificMonthExpenses: (date: Date) => Array<ExpenseData>;
  getSpecificYearExpenses: (date: Date) => Array<ExpenseData>;
  loadExpensesFromStorage: (forceLoad?: boolean) => Promise<boolean>;
  // Sync state management
  setIsSyncing: (syncing: boolean) => void;
};

const noop = () => undefined;
const noopAsyncBool = async () => false;

function endOfLocalDay(date: Date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999
  );
}

export const ExpensesContext = createContext<ExpenseContextType>({
  expenses: [],
  // Sync loading state defaults
  isSyncing: false,
  addExpense: noop,
  setExpenses: noop,
  mergeExpenses: noop,
  deleteExpense: noop,
  restoreExpense: noop,
  restoreExpenses: noop,
  updateExpense: noop,
  updateExpenseId: noop,
  getRecentExpenses: (rangestring: RangeString): Array<ExpenseData> => {
    return [];
  },
  getYearlyExpenses: (yearsBack: number) => {
    // firstDay, lastDay, yearlyExpenses;
    return {
      firstDay: new Date(),
      lastDay: new Date(),
      yearlyExpenses: [],
    };
  },
  getMonthlyExpenses: (monthsBack: number) => {
    // firstDay, lastDay, monthlyExpenses;
    return {
      firstDay: new Date(),
      lastDay: new Date(),
      monthlyExpenses: [],
    };
  },
  getWeeklyExpenses: (weeksBack: number) => {
    // firstDay, lastDay, weeklyExpenses;
    return {
      firstDay: new Date(),
      lastDay: new Date(),
      weeklyExpenses: [],
    };
  },
  getDailyExpenses: (daysBack): Array<ExpenseData> => {
    return [];
  },
  getSpecificDayExpenses: (date: Date): Array<ExpenseData> => {
    return [];
  },
  getSpecificWeekExpenses: (date: Date): Array<ExpenseData> => {
    return [];
  },
  getSpecificMonthExpenses: (date: Date): Array<ExpenseData> => {
    return [];
  },
  getSpecificYearExpenses: (date: Date): Array<ExpenseData> => {
    return [];
  },

  loadExpensesFromStorage: noopAsyncBool,
  // Sync state management defaults
  setIsSyncing: noop,
});

// Fingerprint for offline-created rows vs server rows with different ids.
// Keep uid, editedTimestamp, amount, description, and date in sync when changing matching.
function findOfflineCreatedDuplicateIndex(
  expenses: ExpenseData[],
  incoming: ExpenseData
): number {
  if (!incoming.editedTimestamp) {
    return -1;
  }
  const incomingDate = Number(new Date(incoming.date));
  return expenses.findIndex(
    (exp) =>
      !exp.isDeleted &&
      exp.id !== incoming.id &&
      exp.uid === incoming.uid &&
      exp.editedTimestamp === incoming.editedTimestamp &&
      exp.amount === incoming.amount &&
      exp.description === incoming.description &&
      Number(new Date(exp.date)) === incomingDate
  );
}

/** Expenses visible in the ledger (excludes deleted tombstones). */
export function activeExpenses(expenses: ExpenseData[]): ExpenseData[] {
  return expenses.filter((expense) => !expense.isDeleted);
}

export function mergeExpenseLists(
  state: ExpenseData[],
  newExpenses: ExpenseData[]
): ExpenseData[] {
  return expensesReducer(state, { type: "MERGE", payload: newExpenses });
}

export function expensesReducer(state: ExpenseData[], action) {
  switch (action.type) {
    case "ADD": {
      const id = action.payload?.id;
      if (id && state.some((expense) => expense.id === id)) {
        return state;
      }
      return [action.payload, ...state];
    }
    case "SET": {
      const getSortedState = (data: ExpenseData[]) =>
        data.sort((a: ExpenseData, b: ExpenseData) => {
          return Number(new Date(b.date)) - Number(new Date(a.date));
        });

      const sorted = uniqBy(getSortedState(action.payload), "id");
      return sorted;
    }
    case "MERGE": {
      const newExpenses = action.payload;
      if (!newExpenses || newExpenses.length === 0) {
        return state;
      }

      // Create a map of existing expenses by ID for quick lookup
      const existingExpensesMap = new Map();
      state.forEach((expense) => {
        existingExpensesMap.set(expense.id, expense);
      });

      // Merge new expenses with existing ones
      const mergedExpenses = [...state];

      newExpenses.forEach((newExpense) => {
        const existingExpense = existingExpensesMap.get(newExpense.id);

        if (existingExpense) {
          // Newest wins, in database time. An Expense without serverTimestamp
          // was added or edited here, timed by this device's clock.
          const existingTimestamp =
            existingExpense.serverTimestamp ||
            toServerTime(existingExpense.editedTimestamp || 0);
          const newTimestamp =
            newExpense.serverTimestamp || newExpense.editedTimestamp || 0;

          // The same version, but a delete or undo sent from here can sit on top
          // of an edit this device has not seen: the database's copy has it.
          const isSameVersion =
            !!newExpense.serverTimestamp &&
            newExpense.serverTimestamp === existingExpense.serverTimestamp;

          if (newTimestamp > existingTimestamp || isSameVersion) {
            // Update existing expense with newer data
            const index = mergedExpenses.findIndex(
              (exp) => exp.id === newExpense.id
            );
            if (index !== -1) {
              mergedExpenses[index] = newExpense;
            }
          }
          // If existing is newer, keep existing (do nothing)
        } else {
          const offlineDuplicateIndex = findOfflineCreatedDuplicateIndex(
            mergedExpenses,
            newExpense
          );
          if (offlineDuplicateIndex !== -1) {
            mergedExpenses[offlineDuplicateIndex] = newExpense;
          } else {
            mergedExpenses.push(newExpense);
          }
        }
      });

      // Sort by date (newest first) and remove duplicates
      const getSortedState = (data: ExpenseData[]) =>
        data.sort((a: ExpenseData, b: ExpenseData) => {
          return Number(new Date(b.date)) - Number(new Date(a.date));
        });

      const sorted = uniqBy(getSortedState(mergedExpenses), "id");
      return sorted;
    }
    case "UPDATE": {
      const updatableExpenseIndex = state.findIndex(
        (expense) => expense.id === action.payload.id
      );
      const updatableExpense = state[updatableExpenseIndex];
      const updatedItem = {
        ...updatableExpense,
        ...action.payload.data,
        // The database hasn't timed this edit yet. The time of the version
        // before it would let MERGE replace the edit with an older copy.
        serverTimestamp: undefined,
      };
      const updatedExpenses = [...state];
      updatedExpenses[updatableExpenseIndex] = updatedItem;
      return updatedExpenses;
    }
    case "DELETE": {
      if (action.payload === "temp") {
        return state.filter((expense) => expense.id !== action.payload);
      }
      const deleteIndex = state.findIndex(
        (expense) => expense.id === action.payload,
      );
      if (deleteIndex === -1) {
        return state;
      }
      const deletedAt = Date.now();
      const updatedExpenses = [...state];
      updatedExpenses[deleteIndex] = {
        ...updatedExpenses[deleteIndex],
        isDeleted: true,
        editedTimestamp: deletedAt,
        // Not timed by the database yet, see UPDATE.
        serverTimestamp: undefined,
      };
      return updatedExpenses;
    }
    case "RESTORE": {
      const restoreIndex = state.findIndex(
        (expense) => expense.id === action.payload,
      );
      if (restoreIndex === -1) {
        return state;
      }
      const restoredAt = Date.now();
      const updatedExpenses = [...state];
      updatedExpenses[restoreIndex] = {
        ...updatedExpenses[restoreIndex],
        isDeleted: false,
        editedTimestamp: restoredAt,
        serverTimestamp: undefined,
      };
      return updatedExpenses;
    }
    case "SAVED": {
      const saved: SavedExpense = action.payload;
      // Only the version that was sent, not one changed again since.
      const isSentVersion = (expense: ExpenseData) =>
        expense.id === saved.id &&
        !expense.serverTimestamp &&
        !!expense.isDeleted === saved.isDeleted &&
        (saved.editedTimestamp === undefined ||
          saved.editedTimestamp === expense.editedTimestamp);
      if (!state.some(isSentVersion)) return state;
      return state.map((expense) =>
        isSentVersion(expense)
          ? { ...expense, serverTimestamp: saved.serverTimestamp }
          : expense
      );
    }
    case "UPDATE_ID": {
      const { oldId, newId } = action.payload;
      const expenseIndex = state.findIndex((expense) => expense.id === oldId);
      if (expenseIndex === -1) {
        return state;
      }
      const updatedExpenses = [...state];
      updatedExpenses[expenseIndex] = {
        ...updatedExpenses[expenseIndex],
        id: newId,
      };
      return updatedExpenses;
    }
    default:
      return state;
  }
}

function ExpensesContextProvider({ children }) {
  const [expensesState, dispatch] = useReducer(expensesReducer, []);
  const [isSyncing, setIsSyncing] = React.useState(false);
  const expensesCount = expensesState.length;

  /** Takes over the database's time if this version of the Expense is saved. */
  const applyLatestSave = useCallback((id: string) => {
    const saved = latestSaveOf(id);
    if (saved) dispatch({ type: "SAVED", payload: saved });
  }, []);

  useEffect(() => {
    setSavedExpenseListener(applyLatestSave);
    return () => setSavedExpenseListener(null);
  }, [applyLatestSave]);

  useEffect(() => {
    async function asyncLoadExpenses() {
      await loadExpensesFromStorage(true);
    }
    asyncLoadExpenses();
  }, []);

  useEffect(() => {
    // save expenseState in async
    async function asyncSaveExpenses() {
      if (expensesState?.length > 0)
        // await asyncStoreSetObject("expenses", expensesState);
        setMMKVObject(MMKV_KEYS.EXPENSES, expensesState);
    }
    asyncSaveExpenses();
  }, [expensesState]);

  const addExpense = useCallback((expenseData: ExpenseData, id?: string) => {
    if (!id) id = new Date().getTime().toString();
    if (!expenseData.id) expenseData.id = id;
    dispatch({ type: "ADD", payload: expenseData });
    applyLatestSave(expenseData.id);
  }, [applyLatestSave]);

  const setExpenses = useCallback((expenses: ExpenseData[]) => {
    dispatch({ type: "SET", payload: expenses });
  }, []);

  const mergeExpenses = useCallback((newExpenses: ExpenseData[]) => {
    dispatch({ type: "MERGE", payload: newExpenses });
  }, []);

  const deleteExpense = useCallback((id: string) => {
    dispatch({ type: "DELETE", payload: id });
  }, []);

  const restoreExpense = useCallback((id: string) => {
    dispatch({ type: "RESTORE", payload: id });
    applyLatestSave(id);
  }, [applyLatestSave]);

  const restoreExpenses = useCallback(
    (ids: string[]) => ids.forEach(restoreExpense),
    [restoreExpense]
  );

  const updateExpense = useCallback((id: string, expenseData: ExpenseData) => {
    dispatch({ type: "UPDATE", payload: { id: id, data: expenseData } });
  }, []);

  const updateExpenseId = useCallback((oldId: string, newId: string) => {
    dispatch({ type: "UPDATE_ID", payload: { oldId, newId } });
  }, []);

  const getDailyExpenses = useCallback(
    (daysBack: number) => {
      const today = new Date();
      const dayBack = getDateMinusDays(today, daysBack);
      const dayExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date.toDateString() === dayBack.toDateString()
        );
      });

      return dayExpenses;
    },
    [expensesState]
  );

  const getYearlyExpenses = useCallback(
    (yearsBack: number) => {
      /*
       *  Returns an object containing the first date, last date of a year and
       *  the expenses in that range.
       *  returns {firstDay, lastDay, yearlyExpenses}
       */
      const today = new Date();
      const year = today.getFullYear() - yearsBack;

      const firstDay = new Date(year, 0, 1);
      const lastDay = new Date(year, 11, 31);
      const lastInstant = endOfLocalDay(lastDay);
      const yearlyExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date >= firstDay &&
          expense.date <= lastInstant
        );
      });
      return { firstDay, lastDay, yearlyExpenses };
    },
    [expensesState]
  );

  const getMonthlyExpenses = useCallback(
    (monthsBack: number) => {
      /*
       *  Returns an object containing the first date, last date of a month and
       *  the expenses in that range.
       *  returns {firstDay, lastDay, monthlyExpenses}
       */
      const today = new Date();
      const targetMonthDate = new Date(
        today.getFullYear(),
        today.getMonth() - monthsBack,
        1
      );

      const firstDay = new Date(
        targetMonthDate.getFullYear(),
        targetMonthDate.getMonth(),
        1
      );

      const lastDay = new Date(
        targetMonthDate.getFullYear(),
        targetMonthDate.getMonth() + 1,
        0
      );
      const lastInstant = endOfLocalDay(lastDay);

      const monthlyExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date >= firstDay &&
          expense.date <= lastInstant
        );
      });
      return { firstDay, lastDay, monthlyExpenses };
    },
    [expensesState]
  );

  const getWeeklyExpenses = useCallback(
    (weeksBack: number) => {
      /*
       *  Returns an object containing the first date, last date of a month and
       *  the expenses in that range.
       *  returns {firstDay, lastDay, weeklyExpenses}
       */
      const daysBefore = weeksBack * 7;
      const today = new Date();

      const dayBack = getDateMinusDays(today, daysBefore);
      const prevMonday = getPreviousMondayDate(dayBack);
      const firstDay = prevMonday;
      const lastDay = getDatePlusDays(prevMonday, 6);
      const lastInstant = endOfLocalDay(lastDay);
      const weeklyExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date >= firstDay &&
          expense.date <= lastInstant
        );
      });
      return { firstDay, lastDay, weeklyExpenses };
    },
    [expensesState]
  );

  const getSpecificDayExpenses = useCallback(
    (date: Date) => {
      const dayExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date.toDateString() === date.toDateString()
        );
      });
      return dayExpenses;
    },
    [expensesState]
  );

  const getSpecificWeekExpenses = useCallback(
    (date: Date) => {
      const prevMonday = getPreviousMondayDate(date);
      const firstDay = prevMonday;
      const lastDay = getDatePlusDays(prevMonday, 6);
      const lastInstant = endOfLocalDay(lastDay);
      const weeklyExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date >= firstDay &&
          expense.date <= lastInstant
        );
      });
      return weeklyExpenses;
    },
    [expensesState]
  );

  const getSpecificMonthExpenses = useCallback(
    (date: Date) => {
      const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);

      const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
      const lastInstant = endOfLocalDay(lastDay);

      const monthlyExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date >= firstDay &&
          expense.date <= lastInstant
        );
      });
      return monthlyExpenses;
    },
    [expensesState]
  );

  const getSpecificYearExpenses = useCallback(
    (date: Date) => {
      const firstDay = new Date(date.getFullYear(), 0, 1);

      const lastDay = new Date(date.getFullYear(), 11, 31);
      const lastInstant = endOfLocalDay(lastDay);

      const yearlyExpenses = expensesState.filter((expense) => {
        return (
          !expense.isDeleted &&
          expense.date >= firstDay &&
          expense.date <= lastInstant
        );
      });
      return yearlyExpenses;
    },
    [expensesState]
  );

  const getRecentExpenses = useCallback(
    (rangestring: RangeString) => {
      let expenses = [];
      switch (rangestring) {
        case "day":
          return getDailyExpenses(0);
        case "week":
          expenses = getWeeklyExpenses(0).weeklyExpenses;
          return expenses;
        case "month":
          expenses = getMonthlyExpenses(0).monthlyExpenses;
          return expenses;
        case "year":
          expenses = getYearlyExpenses(0).yearlyExpenses;
          return expenses;
        case "total":
          return activeExpenses(expensesState);

        default:
          return activeExpenses(expensesState);
      }
    },
    [
      expensesState,
      getDailyExpenses,
      getMonthlyExpenses,
      getWeeklyExpenses,
      getYearlyExpenses,
    ]
  );

  const loadExpensesFromStorage = useCallback(
    async (forceLoad = false) => {
      if (!forceLoad && expensesCount !== 0) {
        return false;
      }
      // const loadedExpenses = await asyncStoreGetObject("expenses");
      const loadedExpenses = getMMKVObject(MMKV_KEYS.EXPENSES);
      const expArray = [];
      if (loadedExpenses) {
        loadedExpenses.forEach((expense) => {
          expense.date = new Date(expense.date);
          expense.startDate = new Date(expense.startDate);
          expense.endDate = new Date(expense.endDate);
          expArray.push(expense);
        });
        setExpenses(expArray);
      }
      return true;
    },
    [expensesCount, setExpenses]
  );

  const filteredExpenses = useMemo(
    () => activeExpenses(expensesState),
    [expensesState]
  );

  const value = useMemo(
    () => ({
      expenses: filteredExpenses,
      // Sync loading state
      isSyncing,
      addExpense,
      setExpenses,
      mergeExpenses,
      deleteExpense,
      restoreExpense,
      restoreExpenses,
      updateExpense,
      updateExpenseId,
      getRecentExpenses,
      getYearlyExpenses,
      getMonthlyExpenses,
      getWeeklyExpenses,
      getDailyExpenses,
      getSpecificDayExpenses,
      getSpecificWeekExpenses,
      getSpecificMonthExpenses,
      getSpecificYearExpenses,
      loadExpensesFromStorage,
      // Sync state management
      setIsSyncing,
    }),
    [
      addExpense,
      deleteExpense,
      restoreExpense,
      restoreExpenses,
      filteredExpenses,
      getDailyExpenses,
      getMonthlyExpenses,
      getRecentExpenses,
      getSpecificDayExpenses,
      getSpecificMonthExpenses,
      getSpecificWeekExpenses,
      getSpecificYearExpenses,
      getWeeklyExpenses,
      getYearlyExpenses,
      isSyncing,
      loadExpensesFromStorage,
      mergeExpenses,
      setExpenses,
      setIsSyncing,
      updateExpense,
      updateExpenseId,
    ]
  );

  return (
    <ExpensesContext.Provider value={value}>
      {children}
    </ExpensesContext.Provider>
  );
}

export default ExpensesContextProvider;
ExpensesContextProvider.propTypes = {
  children: PropTypes.node,
};
