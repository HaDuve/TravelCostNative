import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { fireEvent } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import BreakdownList, {
  type BreakdownItem,
} from "../../components/ExpensesOutput/ExpenseStatistics/BreakdownList";
import { DataColors } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { formatExpenseWithCurrency } from "../../util/string";
import { renderWithAppProviders } from "../fixtures/app-providers";

const [BLUE, ORANGE, AQUA] = DataColors;

function item(
  key: string,
  label: string,
  amount: number,
  color: string,
): BreakdownItem {
  return {
    key,
    label,
    amount,
    color,
    leading: <View testID={`leading-${key}`} />,
    onPress: jest.fn(),
  };
}

const CATEGORIES = () => [
  item("accomodation", "Accommodation", 600, BLUE),
  item("food", "Food", 390, ORANGE),
  item("national-travel", "Transport", 10, AQUA),
];

function renderList(
  items: BreakdownItem[],
  props: Partial<React.ComponentProps<typeof BreakdownList>> = {},
) {
  return renderWithAppProviders(
    <BreakdownList testID="breakdown" items={items} {...props} />,
    { wrapNavigation: false, trip: { tripCurrency: "EUR" } },
  );
}

const euros = (amount: number) => formatExpenseWithCurrency(amount, "EUR");

describe("BreakdownList", () => {
  beforeEach(() => {
    jest.mocked(Haptics.impactAsync).mockClear();
  });

  it("shows one row per part with its name, its sum in the Trip currency and what leads it", () => {
    const screen = renderList(CATEGORIES());

    expect(screen.getAllByTestId("breakdown-row")).toHaveLength(3);
    for (const [key, label, amount] of [
      ["accomodation", "Accommodation", 600],
      ["food", "Food", 390],
      ["national-travel", "Transport", 10],
    ] as const) {
      expect(screen.getByText(label)).toBeTruthy();
      expect(screen.getByText(euros(amount))).toBeTruthy();
      expect(screen.getByTestId(`leading-${key}`)).toBeTruthy();
    }
  });

  it("tells every part's share of the whole", () => {
    const screen = renderList(CATEGORIES());

    expect(screen.getByText("60%")).toBeTruthy();
    expect(screen.getByText("39%")).toBeTruthy();
    expect(screen.getByText("1%")).toBeTruthy();
  });

  it("writes <1% for a share that would round to nothing", () => {
    const screen = renderList([
      item("food", "Food", 999, ORANGE),
      item("tips", "Tips", 1, AQUA),
    ]);

    expect(screen.getByText("<1%")).toBeTruthy();
    expect(screen.queryByText("0%")).toBeNull();
  });

  it("reads name, sum and share of a row to VoiceOver as one button", () => {
    const screen = renderList(CATEGORIES());

    expect(
      screen.getByRole("button", { name: `Food, ${euros(390)}, 39%` }),
    ).toBeTruthy();
  });

  it("opens the Expenses behind a row on a tap, with a light tap of the Taptic Engine", () => {
    const items = CATEGORIES();
    const screen = renderList(items);

    fireEvent.press(screen.getByRole("button", { name: /^Food,/ }));

    expect(items[1].onPress).toHaveBeenCalledTimes(1);
    expect(items[0].onPress).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it("shows the shares of all parts in one bar above the rows when asked", () => {
    const screen = renderList(CATEGORIES(), { showShareBar: true });
    const bar = screen.getByTestId("breakdown-share-bar");

    expect(bar.props.accessibilityLabel).toBe(
      "Accommodation 60%, Food 39%, Transport 1%",
    );
    expect(
      screen
        .getAllByTestId("breakdown-share-bar-segment")
        .map(
          (segment) => StyleSheet.flatten(segment.props.style).backgroundColor,
        ),
    ).toEqual([BLUE, ORANGE]);
  });

  it("has no bar of shares unless asked", () => {
    expect(
      renderList(CATEGORIES()).queryByTestId("breakdown-share-bar"),
    ).toBeNull();
  });

  it("has no bar of shares for a single part, which is the whole", () => {
    const screen = renderList([item("food", "Food", 390, ORANGE)], {
      showShareBar: true,
    });

    expect(screen.queryByTestId("breakdown-share-bar")).toBeNull();
    expect(screen.getByText("100%")).toBeTruthy();
  });

  it("counts a part with a negative sum as nothing in the shares", () => {
    const screen = renderList(
      [item("food", "Food", 200, ORANGE), item("refund", "Refund", -50, AQUA)],
      { showShareBar: true },
    );

    expect(screen.getByText("100%")).toBeTruthy();
    expect(screen.getByText("0%")).toBeTruthy();
    expect(screen.getByText(euros(-50))).toBeTruthy();
    expect(
      screen.getByTestId("breakdown-share-bar").props.accessibilityLabel,
    ).toBe("Food 100%, Refund 0%");
  });

  it("says that the period has no Expenses instead of showing an empty list", () => {
    const screen = renderList([], { showShareBar: true });

    expect(screen.getByText(i18n.t("noExpensesInPeriod"))).toBeTruthy();
    expect(screen.queryAllByTestId("breakdown-row")).toHaveLength(0);
    expect(screen.queryByTestId("breakdown-share-bar")).toBeNull();
  });

  it("scrolls what the screen puts above the rows together with them", () => {
    const screen = renderList(CATEGORIES(), {
      header: <Text>August 2026</Text>,
    });

    expect(screen.getByText("August 2026")).toBeTruthy();
  });

  it("keeps a long name on one line beside its sum", () => {
    const screen = renderList([
      item("x", "Unterkunft und Verpflegung für die ganze Gruppe", 80, BLUE),
    ]);

    expect(
      screen.getByText("Unterkunft und Verpflegung für die ganze Gruppe").props
        .numberOfLines,
    ).toBe(1);
    expect(screen.getByText(euros(80)).props.numberOfLines).toBe(1);
  });

  it("lets name, sum and share grow with the text size only as far as the row has room", () => {
    const screen = renderList(CATEGORIES());

    // A row has one height. Larger than this, "Accommodation" lost its end
    // to the sum beside it.
    for (const text of [
      screen.getByText("Accommodation"),
      screen.getByText(euros(600)),
      screen.getByText("60%"),
    ]) {
      expect(text.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.2);
    }
  });
});
