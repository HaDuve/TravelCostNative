import * as React from "react";
import { Dimensions, FlatList, Keyboard, StyleSheet } from "react-native";
import {
  act,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react-native";

const mockNavigate = jest.fn();

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useNavigation: () => ({ navigate: mockNavigate }),
    useFocusEffect: (callback: () => void) => callback(),
  };
});

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("../../store/async-storage", () => ({
  asyncStoreGetItem: jest.fn(async () => null),
  asyncStoreGetObject: jest.fn(async () => null),
  asyncStoreSetItem: jest.fn(async () => undefined),
  asyncStoreSetObject: jest.fn(async () => undefined),
}));

jest.mock("react-native-toast-message/lib/src/Toast", () => ({
  Toast: { show: jest.fn(), hide: jest.fn() },
}));

// The calendar is a library of its own: the test only answers for it.
const mockDatePickerModal = jest.fn();
jest.mock("../../components/UI/DatePickerModal", () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockDatePickerModal(props);
    return null;
  },
}));

import FinderScreen from "../../screens/FinderScreen";
import { i18n } from "../../i18n/i18n";
import { ExpensesContext } from "../../store/expenses-context";
import LayoutContextProvider from "../../store/layout-context";
import { PINNED_HEADER_FADE_HEIGHT } from "../../styles/trip-period-layout-tokens";
import type { ExpenseData } from "../../util/expense";
import { getFormattedDate, toShortFormat, toShortSpan } from "../../util/date";
import { formatExpenseWithCurrency } from "../../util/string";
import { VexoEvents } from "../../util/vexo-constants";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

const asyncStorage = jest.requireMock("../../store/async-storage") as {
  asyncStoreGetItem: jest.Mock;
  asyncStoreGetObject: jest.Mock;
  asyncStoreSetItem: jest.Mock;
};

const tracking = jest.requireMock("../../util/vexo-tracking") as {
  trackEvent: jest.Mock;
};

/** What was reported about the date filter going on and off, in order. */
const dateFilterSwitches = () =>
  tracking.trackEvent.mock.calls
    .filter(([event]) => event === VexoEvents.DATE_FILTER_TOGGLED)
    .map(([, payload]) => payload);

function expenseOn(
  id: string,
  description: string,
  date: Date,
  overrides: Partial<ExpenseData> = {}
) {
  return makeExpense({
    id,
    description,
    date,
    startDate: date,
    endDate: date,
    ...overrides,
  });
}

const taxi = expenseOn("e1", "Taxi", new Date(2026, 4, 11, 9, 30), {
  calcAmount: 12,
  category: "transport",
  categoryString: "Transport",
});
const train = expenseOn("e2", "Night train", new Date(2026, 4, 12, 21, 0), {
  calcAmount: 40,
  category: "transport",
  categoryString: "Transport",
  currency: "JPY",
});
const ramen = expenseOn("e3", "Ramen", new Date(2026, 4, 14, 12, 0), {
  calcAmount: 9,
  splitList: [{ userName: "Carla", amount: 9 }],
});
const EXPENSES = [taxi, train, ramen];

type RenderOptions = {
  expenses?: ExpenseData[];
  size?: [number, number];
};

async function renderFinder({ expenses = EXPENSES, size }: RenderOptions = {}) {
  if (size) {
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width: size[0], height: size[1], scale: 2, fontScale: 1 });
  }
  const screen = renderWithAppProviders(
    <LayoutContextProvider>
      <FinderScreen />
    </LayoutContextProvider>,
    { wrapNavigation: false, expenses: { expenses } }
  );
  // what was searched for last time is read first
  await waitFor(() =>
    expect(asyncStorage.asyncStoreGetItem).toHaveBeenCalledWith(
      "FINDER_searchQuery"
    )
  );
  await act(async () => undefined);
  return screen;
}

type Screen = Awaited<ReturnType<typeof renderFinder>>;

/** Descriptions of the listed Expenses, from the top. */
const found = (screen: Screen) =>
  within(screen.getByTestId("finder-results-list"))
    .queryAllByText(/^(Taxi|Night train|Ramen)$/)
    .map((row) => row.props.children);

const summary = (screen: Screen) =>
  screen.getByTestId("finder-results-sum").props.children as string;

const sumOf = (...expenses: ExpenseData[]) =>
  formatExpenseWithCurrency(
    expenses.reduce((sum, expense) => sum + expense.calcAmount, 0),
    "EUR"
  );

const search = (screen: Screen, text: string) =>
  fireEvent.changeText(screen.getByTestId("autocomplete-field"), text);

const datePicker = () =>
  mockDatePickerModal.mock.calls[mockDatePickerModal.mock.calls.length - 1][0];

function pickDays(start: Date, end: Date) {
  act(() => datePicker().onConfirmRange({ startDate: start, endDate: end }));
}

describe("Finder screen", () => {
  beforeEach(() => {
    asyncStorage.asyncStoreGetItem.mockImplementation(async () => null);
    asyncStorage.asyncStoreGetObject.mockImplementation(async () => null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it("opens with every Expense of the Trip, newest first, under its tab title", async () => {
    const screen = await renderFinder();
    const header = screen.getByTestId("finder-header");

    expect(within(header).getByText(i18n.t("finderTab"))).toBeTruthy();
    expect(within(header).getByText("Japan 2026")).toBeTruthy();
    expect(found(screen)).toEqual(["Ramen", "Night train", "Taxi"]);
    expect(summary(screen)).toBe(
      `${i18n.t("finderResultCount", { count: 3 })} · ${sumOf(...EXPENSES)}`
    );
    expect(screen.queryByTestId("finder-no-results")).toBeNull();
    expect(screen.queryByTestId("finder-nothing-yet")).toBeNull();
  });

  it("groups what it finds under date dividers", async () => {
    const screen = await renderFinder({ expenses: [taxi, train] });

    expect(
      screen
        .getAllByText(/^(Taxi|Night train|\w+day \d\d\.05)$/)
        .map((row) => row.props.children)
    ).toEqual(["Tuesday 12.05", "Night train", "Monday 11.05", "Taxi"]);
  });

  it("says that there is nothing to find yet in a Trip without Expenses", async () => {
    const screen = await renderFinder({ expenses: [] });
    const empty = screen.getByTestId("finder-nothing-yet");

    expect(
      within(empty).getByText(i18n.t("finderNothingYetTitle"))
    ).toBeTruthy();
    expect(within(empty).getByText(i18n.t("finderNothingYetText"))).toBeTruthy();
    // nothing is filtered, so there is nothing to count, chart or clear
    expect(screen.queryByTestId("finder-results-sum")).toBeNull();
    expect(screen.queryByTestId("finder-show-results")).toBeNull();
    expect(screen.queryByTestId("finder-clear-filters")).toBeNull();
    expect(screen.queryByText(i18n.t("noResults"))).toBeNull();
  });

  describe("search", () => {
    it("narrows the list down while typing and counts what is left", async () => {
      const screen = await renderFinder();

      search(screen, "tax");

      expect(found(screen)).toEqual(["Taxi"]);
      expect(summary(screen)).toBe(
        `${i18n.t("finderResultOne")} · ${sumOf(taxi)}`
      );
    });

    it.each([
      ["a category", "transport", ["Night train", "Taxi"]],
      ["a currency", "jpy", ["Night train"]],
      ["a Traveller of the Split", "carla", ["Ramen"]],
      ["every word of several", "night transport", ["Night train"]],
      ["any letter case", "RAMEN", ["Ramen"]],
    ])("finds Expenses by %s", async (_what, query, expected) => {
      const screen = await renderFinder();

      search(screen, query);

      expect(found(screen)).toEqual(expected);
    });

    it("offers a few things to search for before anything is typed", async () => {
      const screen = await renderFinder();

      // they are there before the field is tapped: nothing moves when it is
      expect(
        within(screen.getByTestId("autocomplete-suggestions")).getByText("Alice")
      ).toBeTruthy();

      fireEvent(screen.getByTestId("autocomplete-field"), "focus");

      const chips = within(screen.getByTestId("autocomplete-suggestions"));
      // the Travellers of the Trip come first
      expect(chips.getByText("Alice")).toBeTruthy();
      expect(chips.getByText("Bob")).toBeTruthy();

      fireEvent.press(chips.getByText("Bob"));

      expect(screen.getByTestId("autocomplete-field").props.value).toBe("Bob");
      expect(found(screen)).toEqual(["Night train", "Taxi"]);
    });

    it("says so once when nothing matches, and gets back with one tap", async () => {
      const screen = await renderFinder();

      search(screen, "zeppelin");

      const empty = screen.getByTestId("finder-no-results");
      expect(within(empty).getByText(i18n.t("noResults"))).toBeTruthy();
      expect(within(empty).getByText(i18n.t("finderNoResultsHint"))).toBeTruthy();
      expect(screen.getAllByText(i18n.t("noResults"))).toHaveLength(1);
      expect(screen.queryByTestId("finder-results-sum")).toBeNull();
      expect(screen.queryByTestId("finder-show-results")).toBeNull();

      fireEvent.press(screen.getByTestId("finder-clear-filters"));

      expect(screen.getByTestId("autocomplete-field").props.value).toBe("");
      expect(found(screen)).toEqual(["Ramen", "Night train", "Taxi"]);
      expect(screen.queryByTestId("finder-no-results")).toBeNull();
    });

    it("empties the field with its X and shows everything again", async () => {
      const screen = await renderFinder();
      expect(screen.queryByTestId("autocomplete-clear")).toBeNull();

      search(screen, "ramen");
      fireEvent.press(screen.getByTestId("autocomplete-clear"));

      expect(screen.getByTestId("autocomplete-field").props.value).toBe("");
      expect(found(screen)).toEqual(["Ramen", "Night train", "Taxi"]);
    });

    it("picks up the search of last time", async () => {
      asyncStorage.asyncStoreGetItem.mockImplementation(async (key: string) =>
        key === "FINDER_searchQuery" ? "taxi" : null
      );
      const screen = await renderFinder();

      await waitFor(() => expect(found(screen)).toEqual(["Taxi"]));
      expect(screen.getByTestId("autocomplete-field").props.value).toBe("taxi");
    });

    it("remembers what is searched for", async () => {
      const screen = await renderFinder();

      search(screen, "ramen");

      await waitFor(() =>
        expect(asyncStorage.asyncStoreSetItem).toHaveBeenCalledWith(
          "FINDER_searchQuery",
          "ramen"
        )
      );
    });
  });

  describe("date", () => {
    const dateRow = (screen: Screen) => screen.getByTestId("finder-date-filter");

    it("is open to any date until days are picked", async () => {
      const screen = await renderFinder();

      expect(within(dateRow(screen)).getByText(i18n.t("finderAnyDate"))).toBeTruthy();
      expect(dateRow(screen).props.accessibilityLabel).toBe(
        `${i18n.t("dateLabel")}, ${i18n.t("finderAnyDate")}`
      );
      expect(screen.queryByTestId("finder-date-clear")).toBeNull();
      expect(datePicker().showDatePickerRange).toBe(false);
    });

    it("opens the calendar, and closes it again without a change on cancel", async () => {
      const screen = await renderFinder();

      fireEvent.press(dateRow(screen));
      expect(datePicker().showDatePickerRange).toBe(true);

      act(() => datePicker().onCancelRange());

      expect(datePicker().showDatePickerRange).toBe(false);
      expect(within(dateRow(screen)).getByText(i18n.t("finderAnyDate"))).toBeTruthy();
      expect(found(screen)).toEqual(["Ramen", "Night train", "Taxi"]);
    });

    it("puts the keyboard away when the calendar opens, so that it does not come back over the results", async () => {
      const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => undefined);
      const screen = await renderFinder();
      search(screen, "ta");

      fireEvent.press(dateRow(screen));

      expect(dismiss).toHaveBeenCalled();
      expect(datePicker().showDatePickerRange).toBe(true);
    });

    it("opens the calendar on today while any date counts, whatever day it stood on last time", async () => {
      asyncStorage.asyncStoreGetItem.mockImplementation(async (key: string) =>
        key === "FINDER_startDate" || key === "FINDER_endDate"
          ? "2026-05-11"
          : null
      );
      const screen = await renderFinder();

      fireEvent.press(dateRow(screen));

      // the day is what counts: the stored value carries the time as well
      const today = getFormattedDate(new Date()).slice(0, 10);
      expect(within(dateRow(screen)).getByText(i18n.t("finderAnyDate"))).toBeTruthy();
      expect(datePicker().startDate.slice(0, 10)).toBe(today);
      expect(datePicker().endDate.slice(0, 10)).toBe(today);
    });

    it("picks up the days of last time while they filter", async () => {
      asyncStorage.asyncStoreGetItem.mockImplementation(async (key: string) =>
        key === "FINDER_startDate"
          ? "2026-05-11"
          : key === "FINDER_endDate"
            ? "2026-05-12"
            : null
      );
      asyncStorage.asyncStoreGetObject.mockImplementation(async (key: string) =>
        key === "FINDER_checkedDate" ? true : null
      );
      const screen = await renderFinder();

      await waitFor(() => expect(found(screen)).toEqual(["Night train", "Taxi"]));
      expect(datePicker().startDate).toBe("2026-05-11");
      expect(datePicker().endDate).toBe("2026-05-12");
      expect(screen.getByTestId("finder-date-clear")).toBeTruthy();
    });

    it("keeps the Expenses of the picked days, the last day included", async () => {
      const screen = await renderFinder();
      const from = new Date(2026, 4, 11);
      const to = new Date(2026, 4, 12);

      fireEvent.press(dateRow(screen));
      pickDays(from, to);

      expect(datePicker().showDatePickerRange).toBe(false);
      // the train left at 21:00 on the last day of the span
      expect(found(screen)).toEqual(["Night train", "Taxi"]);
      expect(
        within(dateRow(screen)).getByText(
          toShortSpan(from, to)
        )
      ).toBeTruthy();
      expect(summary(screen)).toBe(
        `${i18n.t("finderResultCount", { count: 2 })} · ${sumOf(taxi, train)}`
      );
    });

    it("names one day as one day", async () => {
      const screen = await renderFinder();
      const day = new Date(2026, 4, 14);

      pickDays(day, day);

      expect(found(screen)).toEqual(["Ramen"]);
      expect(within(dateRow(screen)).getByText(toShortFormat(day))).toBeTruthy();
    });

    it("takes the days away again with the X of the row", async () => {
      const screen = await renderFinder();
      pickDays(new Date(2026, 4, 14), new Date(2026, 4, 14));

      fireEvent.press(screen.getByTestId("finder-date-clear"));

      expect(found(screen)).toEqual(["Ramen", "Night train", "Taxi"]);
      expect(within(dateRow(screen)).getByText(i18n.t("finderAnyDate"))).toBeTruthy();
      expect(screen.queryByTestId("finder-date-clear")).toBeNull();
    });

    it("reports the date filter going on with the first picked days and off with the X", async () => {
      const screen = await renderFinder();

      pickDays(new Date(2026, 4, 11), new Date(2026, 4, 12));
      // other days while the filter is on are no new switch
      pickDays(new Date(2026, 4, 14), new Date(2026, 4, 14));

      expect(dateFilterSwitches()).toEqual([{ enabled: true }]);

      fireEvent.press(screen.getByTestId("finder-date-clear"));

      expect(dateFilterSwitches()).toEqual([{ enabled: true }, { enabled: false }]);
    });

    it("reports the date filter going off when everything is cleared at once", async () => {
      const screen = await renderFinder();
      pickDays(new Date(2026, 4, 11), new Date(2026, 4, 12));
      search(screen, "ramen");

      fireEvent.press(screen.getByTestId("finder-clear-filters"));

      expect(dateFilterSwitches()).toEqual([{ enabled: true }, { enabled: false }]);
    });

    it("reports nothing for a search that is cleared without picked days", async () => {
      const screen = await renderFinder();
      search(screen, "no such thing");

      fireEvent.press(screen.getByTestId("finder-clear-filters"));

      expect(dateFilterSwitches()).toEqual([]);
    });

    it("works together with the search, and both are cleared at once", async () => {
      const screen = await renderFinder();

      pickDays(new Date(2026, 4, 11), new Date(2026, 4, 12));
      search(screen, "ramen");

      expect(found(screen)).toEqual([]);

      fireEvent.press(screen.getByTestId("finder-clear-filters"));

      expect(found(screen)).toEqual(["Ramen", "Night train", "Taxi"]);
      expect(within(dateRow(screen)).getByText(i18n.t("finderAnyDate"))).toBeTruthy();
    });
  });

  describe("results", () => {
    it("opens an Expense from its row", async () => {
      const screen = await renderFinder();

      fireEvent.press(screen.getByText("Night train"));

      expect(mockNavigate).toHaveBeenCalledWith("ManageExpense", {
        expenseId: "e2",
      });
    });

    it("opens the charts of exactly what was found, named after the search", async () => {
      const screen = await renderFinder();
      search(screen, "transport");

      fireEvent.press(screen.getByTestId("finder-show-results"));

      expect(mockNavigate).toHaveBeenCalledTimes(1);
      const [route, params] = mockNavigate.mock.calls[0];
      expect(route).toBe("FilteredPieCharts");
      expect(params.dayString).toBe("transport");
      expect(params.expenses.map((expense: { id: string }) => expense.id)).toEqual(
        ["e1", "e2"]
      );
    });

    it("names the charts of an unfiltered list after all Expenses", async () => {
      const screen = await renderFinder();

      fireEvent.press(screen.getByTestId("finder-show-results"));

      expect(mockNavigate.mock.calls[0][1].dayString).toBe(
        i18n.t("allExpenses")
      );
    });

    it("names the charts after the search word and the days when both are set", async () => {
      const screen = await renderFinder();
      const from = new Date(2026, 4, 11);
      const to = new Date(2026, 4, 12);
      pickDays(from, to);
      search(screen, " transport ");

      fireEvent.press(screen.getByTestId("finder-show-results"));

      expect(mockNavigate.mock.calls[0][1].dayString).toBe(
        `transport, ${toShortSpan(from, to)}`
      );
    });

    it("delivers taps to rows and closes the keyboard on scroll", async () => {
      const screen = await renderFinder();
      const list = screen.UNSAFE_getByType(FlatList);

      expect(list.props.keyboardShouldPersistTaps).toBe("handled");
      expect(list.props.keyboardDismissMode).toBe("on-drag");
    });

    it("shows an edited Expense right away", async () => {
      let edit: (expenses: ExpenseData[]) => void;
      const FinderWithStore = () => {
        const base = React.useContext(ExpensesContext);
        const [expenses, setExpenses] = React.useState([
          makeExpense({ id: "e1", description: "Taxi" }),
        ]);
        edit = setExpenses;
        return (
          <ExpensesContext.Provider value={{ ...base, expenses }}>
            <FinderScreen />
          </ExpensesContext.Provider>
        );
      };
      const screen = renderWithAppProviders(
        <LayoutContextProvider>
          <FinderWithStore />
        </LayoutContextProvider>,
        { wrapNavigation: false }
      );
      await waitFor(() => expect(screen.getByText("Taxi")).toBeTruthy());

      act(() => edit([makeExpense({ id: "e1", description: "Night bus" })]));

      expect(screen.getByText("Night bus")).toBeTruthy();
      expect(screen.queryByText("Taxi")).toBeNull();
    });
  });

  describe("layout", () => {
    const styleOf = (screen: Screen, testID: string) =>
      StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<
        string,
        unknown
      >;

    const bodyDirection = (screen: Screen) =>
      styleOf(screen, "finder-body").flexDirection;

    it.each([
      ["a phone", 390, 844],
      ["a phone on its side", 844, 390],
      ["an iPad upright", 834, 1194],
    ])("stacks the filters above the results on %s", async (_name, width, height) => {
      const screen = await renderFinder({ size: [width, height] });

      expect(bodyDirection(screen)).toBeUndefined();
      expect(styleOf(screen, "finder-filters").width).toBeUndefined();
      expect(screen.getByTestId("finder-results-list")).toBeTruthy();
      // nothing stands beside the chips: they run on to the edge of the screen
      expect(styleOf(screen, "autocomplete-suggestions").overflow).toBe("visible");
    });

    it.each([
      ["a Mac window", 1512, 945],
      ["a 13 inch iPad on its side", 1376, 1032],
    ])("lists the results beside the filters on %s", async (_name, width, height) => {
      const screen = await renderFinder({ size: [width, height] });

      expect(bodyDirection(screen)).toBe("row");
      expect(styleOf(screen, "finder-filters").width).toBe(380);
      expect(found(screen)).toEqual(["Ramen", "Night train", "Taxi"]);
      // the chips end at their column: they lay over the first result
      expect(styleOf(screen, "autocomplete-suggestions").overflow).toBe("hidden");

      fireEvent.press(screen.getByText("Night train"));
      expect(mockNavigate).toHaveBeenCalledWith("ManageExpense", {
        expenseId: "e2",
      });
    });

    it("keeps the title, the filters and the results in one centered page on an iPad on its side", async () => {
      const screen = await renderFinder({ size: [1180, 820] });
      const page = within(screen.getByTestId("finder-page"));

      expect(styleOf(screen, "finder-page")).toMatchObject({
        maxWidth: 960,
        alignSelf: "center",
      });
      expect(page.getByTestId("finder-header")).toBeTruthy();
      expect(page.getByTestId("finder-filters")).toBeTruthy();
      // the results end where the filters end
      expect(styleOf(screen, "finder-results-list").maxWidth).toBeUndefined();
    });

    it("starts the filters with free room, so the search field rests clear of the fade under the header", async () => {
      const screen = await renderFinder({ size: [390, 844] });

      expect(screen.getByTestId("finder-header-fade")).toBeTruthy();
      expect(styleOf(screen, "finder-filters").paddingTop).toBe(
        PINNED_HEADER_FADE_HEIGHT
      );
      // the results follow the filters there, not the header
      expect(
        StyleSheet.flatten(
          screen.getByTestId("finder-results-list").props.contentContainerStyle
        ).paddingTop
      ).toBe(0);
    });

    it("starts the results with the same free room where they stand beside the filters", async () => {
      const screen = await renderFinder({ size: [1376, 1032] });

      expect(styleOf(screen, "finder-filters").paddingTop).toBe(
        PINNED_HEADER_FADE_HEIGHT
      );
      expect(
        StyleSheet.flatten(
          screen.getByTestId("finder-results-list").props.contentContainerStyle
        ).paddingTop
      ).toBe(PINNED_HEADER_FADE_HEIGHT);
    });

    it("keeps the search suggestions above the results", async () => {
      const screen = await renderFinder();

      expect(styleOf(screen, "finder-filters").zIndex).toBeGreaterThan(1);
    });
  });
});
