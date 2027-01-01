import * as React from "react";
import { Dimensions, StyleSheet } from "react-native";

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("../../components/ExpensesOutput/ExpenseCountryFlag", () => {
  const { View } = require("react-native");
  return function MockExpenseCountryFlag({ containerStyle }: { containerStyle?: unknown }) {
    return <View testID="expense-item-country-flag" style={containerStyle} />;
  };
});

import ExpenseListRow from "../../components/ExpensesOutput/ExpenseListRow";
import LayoutContextProvider from "../../store/layout-context";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { expenseListMetrics } from "../../styles/expense-list-row-layout-tokens";
import { layoutFor } from "../../util/layout";

const expense = makeExpense({
  country: "Japan",
  whoPaid: "Alice",
  splitList: [
    { userName: "Alice", amount: 50 },
    { userName: "Bob", amount: 50 },
  ],
});

function flattenRow(screen: { getByTestId: (id: string) => any }) {
  return StyleSheet.flatten(
    screen.getByTestId("expense-list-row-shell").props.style
  ) as Record<string, unknown>;
}

function renderExpenseListRow(
  layoutVariant: "ledger" | "templatePicker",
  width: number,
  height: number
) {
  jest.spyOn(Dimensions, "get").mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale: 1,
  });

  return renderWithAppProviders(
    <LayoutContextProvider>
      <ExpenseListRow
        {...expense}
        layoutVariant={layoutVariant}
        onPress={jest.fn()}
      />
    </LayoutContextProvider>,
    {
      wrapNavigation: false,
      settings: {
        settings: {
          showFlags: true,
          showWhoPaid: true,
        },
      },
    }
  );
}

describe("ExpenseListRow layout", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    [390, 844],
    [736, 414],
    [1194, 834],
  ])("draws a ledger row at the fixed height of the list at %dx%d", (width, height) => {
    const row = flattenRow(renderExpenseListRow("ledger", width, height));
    const { rowHeight } = expenseListMetrics(layoutFor({ width, height }));

    expect(row.height).toBe(rowHeight);
    expect(row.flexDirection).toBe("row");
    expect(row.alignItems).toBe("center");
  });

  it("lets a template picker row grow with its Description", () => {
    const row = flattenRow(renderExpenseListRow("templatePicker", 390, 844));

    expect(row.height).toBeUndefined();
    expect(row.minHeight).toBe(68);
    expect(row.flexDirection).toBe("row");
    expect(row.alignItems).toBe("center");
  });

  it("shows up to two lines of a template's Description and one in the ledger", () => {
    const lines = (variant: "ledger" | "templatePicker") =>
      renderExpenseListRow(variant, 390, 844).getByTestId(
        "expense-item-description"
      ).props.numberOfLines;

    expect(lines("ledger")).toBe(1);
    expect(lines("templatePicker")).toBe(2);
  });
});
