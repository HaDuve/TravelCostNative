import * as React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { within } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useFocusEffect: jest.fn(),
  };
});

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("react-native-toast-message", () => ({
  show: jest.fn(),
  hide: jest.fn(),
  default: { show: jest.fn(), hide: jest.fn() },
}));

import SplitSummaryScreen from "../../screens/SplitSummaryScreen";
import LayoutContextProvider from "../../store/layout-context";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { layoutFor } from "../../util/layout";
import { PINNED_HEADER_FADE_HEIGHT } from "../../styles/trip-period-layout-tokens";

function renderSplitSummaryAt(width: number, height: number) {
  jest.spyOn(Dimensions, "get").mockReturnValue({
    width,
    height,
    scale: 3,
    fontScale: 1,
  });

  const navigation = { navigate: jest.fn(), pop: jest.fn(), popToTop: jest.fn() };

  return renderWithAppProviders(
    <LayoutContextProvider>
      <SplitSummaryScreen navigation={navigation as any} />
    </LayoutContextProvider>,
    {
      wrapNavigation: false,
      trip: {
        tripid: "t1",
        tripCurrency: "EUR",
        isPaid: "notPaid",
        isPaidTimestamp: 0,
        fetchAndSettleCurrentTrip: jest.fn(async () => {}),
      },
      user: { userName: "Alice", freshlyCreated: false },
      expenses: {
        expenses: [
          makeExpense({
            whoPaid: "Alice",
            amount: 100,
            calcAmount: 100,
            currency: "EUR",
            splitList: [
              { userName: "Alice", amount: 50 },
              { userName: "Bob", amount: 50 },
            ],
          }),
        ],
      },
      orientation: {
        isPortrait: height > width,
        isLandscape: width > height,
        isTablet: width >= 768,
      },
    }
  );
}

describe("SplitSummary tablet layout", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("centers the page at the width of content on wide viewports, header included", async () => {
    const screen = renderSplitSummaryAt(1194, 834);
    const page = screen.getByTestId("split-summary-page");
    const pageStyle = StyleSheet.flatten(page.props.style) as Record<
      string,
      unknown
    >;

    expect(pageStyle.maxWidth).toBe(960);
    expect(pageStyle.alignSelf).toBe("center");
    // the title stands above the Balances, at their left edge
    expect(within(page).getByTestId("split-summary-header")).toBeTruthy();
    expect(within(page).getByTestId("split-summary-content-frame")).toBeTruthy();
  });

  it("fills the window next to the sidebar on desktop", async () => {
    const screen = renderSplitSummaryAt(1512, 945);
    const pageStyle = StyleSheet.flatten(
      screen.getByTestId("split-summary-page").props.style
    ) as Record<string, unknown>;

    expect(pageStyle.maxWidth).toBe(1440);
    expect(pageStyle.paddingHorizontal).toBe(24);
  });

  it.each([
    ["an iPad on its side", 1194, 834],
    ["a phone on its side", 844, 390],
  ])("stands totals and settling beside the Balances on %s", async (_name, width, height) => {
    const screen = renderSplitSummaryAt(width, height);
    const side = within(await screen.findByTestId("split-summary-side-column"));

    expect(side.getByTestId("split-summary-totals")).toBeTruthy();
    expect(side.getByTestId("split-summary-settle")).toBeTruthy();
    expect(screen.queryByTestId("split-summary-footer")).toBeNull();
    expect(
      StyleSheet.flatten(
        screen.getByTestId("split-summary-content-frame").props.style
      )
    ).toMatchObject({ flexDirection: "row" });
    // the rows keep a column of their own
    expect(side.queryByTestId("split-balance-row-Bob-Alice")).toBeNull();
    expect(screen.getByTestId("split-balance-row-Bob-Alice")).toBeTruthy();
  });

  it.each([
    ["a phone", 390, 844],
    ["a 13 inch iPad upright", 1032, 1376],
  ])("stacks totals, Balances and settling on %s", async (_name, width, height) => {
    const screen = renderSplitSummaryAt(width, height);
    const list = within(await screen.findByTestId("split-summary-balance-list"));

    // the totals scroll with the rows, the action stays in reach below them
    expect(list.getByTestId("split-summary-totals")).toBeTruthy();
    expect(list.getByTestId("split-balance-row-Bob-Alice")).toBeTruthy();
    expect(
      within(screen.getByTestId("split-summary-footer")).getByTestId(
        "split-summary-settle"
      )
    ).toBeTruthy();
    expect(screen.queryByTestId("split-summary-side-column")).toBeNull();
  });

  it.each([
    ["a phone", 390, 844],
    ["an iPad on its side", 1194, 834],
  ])(
    "starts what scrolls with free room on %s, so the first card rests clear of the fade under the header",
    async (_name, width, height) => {
      const screen = renderSplitSummaryAt(width, height);
      const list = await screen.findByTestId("split-summary-balance-list");
      const side = screen.queryByTestId("split-summary-side-column");

      expect(screen.getByTestId("split-summary-header-fade")).toBeTruthy();
      for (const scrolled of side ? [list, side] : [list]) {
        expect(
          StyleSheet.flatten(scrolled.props.contentContainerStyle).paddingTop
        ).toBeGreaterThanOrEqual(PINNED_HEADER_FADE_HEIGHT);
      }
    }
  );

  it("leaves the page gutter to the cards, so rows are not squeezed twice", async () => {
    const layout = layoutFor({ width: 1194, height: 834 });
    const screen = renderSplitSummaryAt(1194, 834);
    const list = screen.getByTestId("split-summary-balance-list");
    const listStyle = StyleSheet.flatten(list.props.style) as Record<
      string,
      unknown
    >;
    const frame = StyleSheet.flatten(
      screen.getByTestId("split-summary-content-frame").props.style
    ) as Record<string, unknown>;

    expect(listStyle.paddingHorizontal).toBeUndefined();
    expect(frame.paddingHorizontal).toBeUndefined();
    expect(
      StyleSheet.flatten(list.props.contentContainerStyle).paddingBottom
    ).toBe(layout.space(5));
  });
});
