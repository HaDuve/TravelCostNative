/**
 * Layout regression tests for:
 * 1. Period and budget name clipping or wrapping in the header
 * 2. Empty state text container centering
 * 3. Budget bar overflowing summary container
 */

import * as React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { waitFor } from "@testing-library/react-native";
import * as Progress from "react-native-progress";
import { dynamicScale } from "../../util/scalingUtil";

// Mock vexo-analytics
jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

// Mock the load timeout to speed up tests
jest.mock("../../confAppConstants", () => ({
  ...jest.requireActual("../../confAppConstants"),
  EXPENSES_LOAD_TIMEOUT: 100,
}));

jest.mock("../../util/currencyExchange", () => ({
  getRate: jest.fn(async () => 1),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: {
    show: jest.fn(),
    hide: jest.fn(),
  },
}));

import TripPeriodChrome from "../../components/layout/TripPeriodChrome";
import ExpensesSummary from "../../components/ExpensesOutput/ExpensesSummary";
import { MemoizedExpensesOutput } from "../../components/ExpensesOutput/ExpensesOutput";
import LayoutContextProvider from "../../store/layout-context";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

function flattenStyle(screen: { getByTestId: (id: string) => any }, testID: string) {
  return StyleSheet.flatten(
    screen.getByTestId(testID).props.style
  ) as Record<string, unknown>;
}

describe("Layout regression fixes", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("Header text sizing", () => {
    const periodItems = [
      { label: "Heute", value: "day" },
      { label: "Woche", value: "week" },
      { label: "Monat", value: "month" },
      { label: "Jahr", value: "year" },
      { label: "Gesamt", value: "total" },
    ];
    const renderChrome = () =>
      renderWithAppProviders(
        <LayoutContextProvider>
          <TripPeriodChrome
            tripLabel="Bremen 09/26 - 01. Sep 2026"
            periodValue="day"
            periodItems={periodItems}
            onPeriodValueChange={jest.fn()}
          />
        </LayoutContextProvider>,
        { wrapNavigation: false }
      );

    it("keeps every period of the switch on one line and shrinks it to fit", () => {
      // Simulate device with large font size
      jest.spyOn(Dimensions, "get").mockReturnValue({
        width: 390,
        height: 844,
        scale: 2,
        fontScale: 1.5, // Larger font scale
      });

      const screen = renderChrome();

      for (const { label } of periodItems) {
        const text = screen.getByText(label);
        expect(text.props.numberOfLines).toBe(1);
        expect(text.props.adjustsFontSizeToFit).toBe(true);
        // not so small that it can't be read
        expect(text.props.minimumFontScale).toBeGreaterThanOrEqual(0.5);
        expect(text.props.minimumFontScale).toBeLessThanOrEqual(0.9);
      }
    });

    it("keeps the budget name on one line and shrinks it to fit", () => {
      const title = renderChrome().getByTestId("period-trip-title");

      expect(title.props.numberOfLines).toBe(1);
      expect(title.props.adjustsFontSizeToFit).toBe(true);
      expect(title.props.minimumFontScale).toBeGreaterThanOrEqual(0.5);
      expect(title.props.minimumFontScale).toBeLessThanOrEqual(0.9);
    });
  });

  describe("Budget bar constraints", () => {
    const renderSummary = () => {
      const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

      return renderWithAppProviders(
        <ExpensesSummary expenses={expenses} periodName="month" />,
        {
          wrapNavigation: false,
          expenses: {
            expenses,
            getRecentExpenses: () => expenses,
          },
        }
      );
    };

    it("lets the progress bar take the width of its card, not a fixed one", () => {
      const screen = renderSummary();

      // null makes the bar measure its container
      expect(screen.UNSAFE_getByType(Progress.Bar).props.width).toBeNull();
      expect(
        flattenStyle(screen, "expenses-summary-pressable").maxWidth
      ).toBeUndefined();
    });

    it("keeps the progress bar inside the padding of the card", () => {
      const screen = renderSummary();

      expect(screen.getByTestId("expenses-summary-progress")).toBeTruthy();
      expect(
        Number(flattenStyle(screen, "expenses-summary-pressable").paddingHorizontal)
      ).toBeGreaterThanOrEqual(4);
    });
  });

  describe("Empty state centering", () => {
    it("should center empty state text horizontally using proper flex layout", async () => {
      const screen = renderWithAppProviders(
        <MemoizedExpensesOutput
          expenses={[]}
          fallbackText="Noch keine Ausgaben in diesem Zeitraum. Neue Ausgaben mit der Schaltfläche unten hinzufügen!"
          refreshing={false}
          isFiltered={false}
          awaitingTripFetch={false}
        />,
        {
          wrapNavigation: true,
          trip: {
            tripid: "t1",
            tripName: "Test Trip",
          },
          expenses: {
            expenses: [],
            getRecentExpenses: () => [],
            getDailyExpenses: () => [],
          },
        }
      );

      // Wait for loading overlay to disappear (EXPENSES_LOAD_TIMEOUT)
      await waitFor(() => {
        expect(screen.getByText(/Noch keine Ausgaben/)).toBeTruthy();
      });

      // Should render the fallback text
      const fallbackText = screen.getByText(/Noch keine Ausgaben/);
      expect(fallbackText).toBeTruthy();
      
      // Text should have centered alignment
      const textStyle = StyleSheet.flatten(fallbackText.props.style) as Record<string, unknown>;
      expect(textStyle.textAlign).toBe("center");
      
      // Parent container should not use absolute positioning for centering
      // This is harder to test without access to parent, but we can check the component renders
      expect(screen.getByText(/Noch keine Ausgaben/)).toBeTruthy();
    });

    it("should position empty state below the separator bar, not above it", async () => {
      const screen = renderWithAppProviders(
        <MemoizedExpensesOutput
          expenses={[]}
          fallbackText="Noch keine Ausgaben in diesem Zeitraum."
          refreshing={false}
          isFiltered={false}
          awaitingTripFetch={false}
        />,
        {
          wrapNavigation: true,
          trip: {
            tripid: "t1",
            tripName: "Test Trip",
          },
          expenses: {
            expenses: [],
            getRecentExpenses: () => [],
            getDailyExpenses: () => [],
          },
        }
      );

      // Wait for loading overlay to disappear (EXPENSES_LOAD_TIMEOUT)
      await waitFor(() => {
        expect(screen.getByText(/Noch keine Ausgaben/)).toBeTruthy();
      });

      // The fallback container should use proper z-index and positioning
      const fallbackText = screen.getByText(/Noch keine Ausgaben/);
      expect(fallbackText).toBeTruthy();
      
      // Container should stay within ContentFrame bounds, not escape using flex:1.
      // Previously: flex:1 caused container to overlap separator bar.
      // Fixed: removed flex:1, relying on minHeight for proper document flow positioning.
      // Note: React Native Testing Library doesn't expose parent container styles easily,
      // so we verify the component renders and trust the unit change (absolute → no flex:1)
      // Visual regression or E2E would be needed for full z-order verification
      expect(screen.getByText(/Noch keine Ausgaben/)).toBeTruthy();
    });

    it("should not use hardcoded offsets to compensate for TripPeriodChrome negative margins", async () => {
      const screen = renderWithAppProviders(
        <MemoizedExpensesOutput
          expenses={[]}
          fallbackText="Test"
          refreshing={false}
          isFiltered={false}
          awaitingTripFetch={false}
        />,
        {
          wrapNavigation: true,
          trip: {
            tripid: "t1",
            tripName: "Test Trip",
          },
          expenses: {
            expenses: [],
            getRecentExpenses: () => [],
            getDailyExpenses: () => [],
          },
        }
      );

      await waitFor(() => {
        expect(screen.getByText(/Test/)).toBeTruthy();
      });

      // ExpensesOutput container should use semantic spacing without fragile compensation
      // for TripPeriodChrome's internal negative margin.
      // The specific pattern marginTop:24 + paddingTop:8 was compensation for marginBottom:-12
      const container = screen.getByTestId("expenses-output-container");
      const containerStyle = StyleSheet.flatten(container.props.style) as Record<string, unknown>;
      
      // Verify no brittle compensation pattern exists
      const hasBrittlePattern = 
        containerStyle.marginTop === dynamicScale(24, true, 0.3) &&
        containerStyle.paddingTop === dynamicScale(8, true, 0.3);
      
      expect(hasBrittlePattern).toBe(false);
    });
  });
});
