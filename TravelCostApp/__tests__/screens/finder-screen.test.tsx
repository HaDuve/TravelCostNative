import * as React from "react";
import { Dimensions, ScrollView, StyleSheet } from "react-native";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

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
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("../../store/async-storage", () => ({
  asyncStoreGetItem: jest.fn(async () => null),
  asyncStoreGetObject: jest.fn(async () => null),
  asyncStoreSetItem: jest.fn(async () => {}),
  asyncStoreSetObject: jest.fn(async () => {}),
}));

jest.mock("react-native-toast-message/lib/src/Toast", () => ({
  Toast: { show: jest.fn(), hide: jest.fn() },
}));

jest.mock("../../components/UI/Autocomplete", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockAutocomplete(props: { containerStyle?: object }) {
    return <View testID="mock-autocomplete" style={props.containerStyle} />;
  };
});

jest.mock("../../components/UI/DatePickerContainer", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockDatePickerContainer(props: { containerStyle?: object }) {
    return <View testID="mock-date-picker" style={props.containerStyle} />;
  };
});
jest.mock("../../components/UI/DatePickerModal", () => () => null);

import FinderScreen from "../../screens/FinderScreen";
import { ActionRowTokens } from "../../styles/action-row-tokens";
import {
  FINDER_FILTER_CLEAR_SLOT_WIDTH,
  FINDER_FILTER_CONTENT_WIDTH,
  finderFilterRowStyles,
} from "../../styles/finder-filter-row-styles";
import { ExpensesContext } from "../../store/expenses-context";
import LayoutContextProvider from "../../store/layout-context";
import type { ExpenseData } from "../../util/expense";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

function flattenStyle(screen: { getByTestId: (id: string) => any }, testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<
    string,
    unknown
  >;
}

describe("Finder screen", () => {
  it("shows the Finder title and empty-results state", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
      expect(screen.getByText("No Results")).toBeTruthy();
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  });

  it("shows no query line while no filter is active", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
    });

    expect(screen.queryByTestId("finder-query")).toBeNull();
    expect(screen.queryByTestId("finder-results-sum")).toBeNull();
  });

  it("delivers taps to controls while the keyboard is open", () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    const scrollView = screen.UNSAFE_getByType(ScrollView);
    expect(scrollView.props.keyboardShouldPersistTaps).toBe("handled");
  });

  it("reserves a clear column on both Finder filter rows when filters are inactive", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
    });

    expect(screen.getByTestId("finder-search-filter-clear-slot")).toBeTruthy();
    expect(screen.getByTestId("finder-date-filter-clear-slot")).toBeTruthy();
  });

  it("gives search and date filter content the same fixed width", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
    });

    const searchContent = flattenStyle(screen, "finder-search-filter-content");
    const dateContent = flattenStyle(screen, "finder-date-filter-content");

    expect(searchContent.width).toBe(FINDER_FILTER_CONTENT_WIDTH);
    expect(dateContent.width).toBe(FINDER_FILTER_CONTENT_WIDTH);
    expect(searchContent.width).toBe(
      finderFilterRowStyles.filterContentColumn.width
    );
  });

  it("vertically centers filter row checkbox and clear with content", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
    });

    expect(flattenStyle(screen, "finder-search-filter").alignItems).toBe(
      "center"
    );
    expect(flattenStyle(screen, "finder-date-filter").alignItems).toBe(
      "center"
    );
    expect(
      flattenStyle(screen, "finder-search-filter-checkbox").marginTop
    ).toBeUndefined();
    expect(
      flattenStyle(screen, "finder-date-filter-checkbox").marginTop
    ).toBeUndefined();
  });

  it("keeps the search clear column width when the filter becomes active", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
    });

    const widthBefore = flattenStyle(
      screen,
      "finder-search-filter-clear-slot"
    ).width;

    fireEvent.press(screen.getAllByRole("checkbox")[0]);

    const widthAfter = flattenStyle(
      screen,
      "finder-search-filter-clear-slot"
    ).width;
    expect(widthAfter).toBe(widthBefore);
    expect(widthAfter).toBe(FINDER_FILTER_CLEAR_SLOT_WIDTH);
  });

  it("uses a full-width ActionRow with standard border radius for results", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByTestId("finder-show-results")).toBeTruthy();
    });

    const rowStyle = flattenStyle(screen, "finder-show-results");
    expect(rowStyle.borderRadius).toBe(ActionRowTokens.borderRadius);
    expect(rowStyle.alignSelf).toBe("stretch");
  });

  it("keeps the date clear column width when the filter becomes active", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
    });

    const widthBefore = flattenStyle(
      screen,
      "finder-date-filter-clear-slot"
    ).width;

    fireEvent.press(screen.getAllByRole("checkbox")[1]);

    const widthAfter = flattenStyle(screen, "finder-date-filter-clear-slot")
      .width;
    expect(widthAfter).toBe(widthBefore);
    expect(widthAfter).toBe(FINDER_FILTER_CLEAR_SLOT_WIDTH);
  });

  it("uses the same clear column width on search and date filter rows", async () => {
    const screen = renderWithAppProviders(<FinderScreen />, {
      wrapNavigation: false,
      expenses: { expenses: [] },
    });

    await waitFor(() => {
      expect(screen.getByText("Finder")).toBeTruthy();
    });

    const searchClear = flattenStyle(
      screen,
      "finder-search-filter-clear-slot"
    );
    const dateClear = flattenStyle(screen, "finder-date-filter-clear-slot");

    expect(searchClear.width).toBe(dateClear.width);
    expect(searchClear.width).toBe(FINDER_FILTER_CLEAR_SLOT_WIDTH);
    expect(searchClear.width).toBe(finderFilterRowStyles.clearColumn.width);
  });

  describe("on desktop windows", () => {
    afterEach(() => {
      jest.restoreAllMocks();
      mockNavigate.mockClear();
    });

    it("lists the results next to the filters instead of behind a button", async () => {
      jest
        .spyOn(Dimensions, "get")
        .mockReturnValue({ width: 1512, height: 945, scale: 2, fontScale: 1 });
      const screen = renderWithAppProviders(
        <LayoutContextProvider>
          <FinderScreen />
        </LayoutContextProvider>,
        {
          wrapNavigation: false,
          expenses: {
            expenses: [makeExpense({ id: "e1", description: "Night train" })],
          },
        }
      );

      await waitFor(() => {
        expect(screen.getByTestId("finder-results-list")).toBeTruthy();
      });
      expect(screen.queryByTestId("finder-show-results")).toBeNull();
      // With flex set, iOS gives the card no height and cuts off its title.
      const filters = screen.UNSAFE_getAllByType(ScrollView)[0];
      expect(
        StyleSheet.flatten(filters.props.contentContainerStyle).flex
      ).toBeUndefined();

      fireEvent.press(screen.getByText("Night train"));
      expect(mockNavigate).toHaveBeenCalledWith("ManageExpense", {
        expenseId: "e1",
      });
    });

    it("shows an edited expense right away", async () => {
      jest
        .spyOn(Dimensions, "get")
        .mockReturnValue({ width: 1512, height: 945, scale: 2, fontScale: 1 });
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

    it("groups the results under date dividers, newest first", async () => {
      jest
        .spyOn(Dimensions, "get")
        .mockReturnValue({ width: 1512, height: 945, scale: 2, fontScale: 1 });
      const on = (id: string, description: string, date: Date) =>
        makeExpense({ id, description, date, startDate: date, endDate: date });
      const taxi = on("e1", "Taxi", new Date(2026, 4, 11, 9, 30));
      const train = on("e2", "Night train", new Date(2026, 4, 12, 21, 0));
      const screen = renderWithAppProviders(
        <LayoutContextProvider>
          <FinderScreen />
        </LayoutContextProvider>,
        { wrapNavigation: false, expenses: { expenses: [taxi, train] } }
      );

      const rows = () =>
        screen
          .getAllByText(/^(Taxi|Night train|\w+day \d\d\.05)$/)
          .map((row) => row.props.children);

      await waitFor(() => {
        expect(rows()).toEqual([
          "Tuesday 12.05",
          "Night train",
          "Monday 11.05",
          "Taxi",
        ]);
      });
    });
  });
});
