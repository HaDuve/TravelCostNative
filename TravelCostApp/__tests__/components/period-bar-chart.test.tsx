import * as React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render, within } from "@testing-library/react-native";

import PeriodBarChart, {
  type PeriodBar,
} from "../../components/charts/PeriodBarChart";
import { Colors, scaled } from "../../constants/theme";

const WEEK: PeriodBar[] = [
  { key: "mon", label: "Mon", accessibilityLabel: "Monday, €40", value: 40 },
  { key: "tue", label: "Tue", accessibilityLabel: "Tuesday, €120", value: 120 },
  { key: "wed", label: "Wed", accessibilityLabel: "Wednesday, €0", value: 0 },
  {
    key: "thu",
    label: "Thu",
    accessibilityLabel: "Thursday, €75",
    value: 75,
    isCurrent: true,
  },
];

const euros = (value: number) => `€${value}`;

type Screen = ReturnType<typeof render>;
type Flat = Record<string, unknown>;

function renderChart(
  props: Partial<React.ComponentProps<typeof PeriodBarChart>> = {},
) {
  return render(
    <PeriodBarChart
      testID="chart"
      bars={WEEK}
      formatTick={euros}
      plotHeight={100}
      {...props}
    />,
  );
}

/** The column inside every slot of the plot; null where nothing was spent. */
function columns(screen: Screen): (Flat | null)[] {
  return screen.getAllByTestId("chart-bar").map((slot) => {
    const [column] = within(slot).queryAllByTestId("chart-column");
    return column ? (StyleSheet.flatten(column.props.style) as Flat) : null;
  });
}

/** The texts of the value axis: every text that formatTick made. */
function tickLabels(screen: Screen): string[] {
  const shown = screen
    .UNSAFE_getAllByType(Text)
    .filter((text) => text.props.accessible !== false)
    .map((text) => String(text.props.children));
  return shown.filter((label) => label.startsWith("€"));
}

describe("PeriodBarChart", () => {
  it("draws one column per period on a baseline, with the short name of the period below it", () => {
    const screen = renderChart();

    expect(screen.getAllByTestId("chart-bar")).toHaveLength(4);
    for (const { label } of WEEK) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it("scales the axis in round steps up to the highest spend", () => {
    const screen = renderChart();

    expect(tickLabels(screen)).toEqual(["€0", "€50", "€100", "€150"]);
  });

  it("makes room on the axis for a budget above every spend", () => {
    const screen = renderChart({ budget: 400 });

    expect(tickLabels(screen)).toEqual(["€0", "€200", "€400"]);
  });

  it("draws the budget as a dashed line across the plot", () => {
    const screen = renderChart({ budget: 100 });
    const line = screen.getByTestId("chart-budget-line");

    const { bottom } = StyleSheet.flatten(line.props.style) as Flat;

    // 100 of the 150 at the top of the axis; the line is 2 points thick
    expect(Number(bottom) + 1).toBeCloseTo((scaled(100) * 100) / 150);
  });

  it("draws no budget line without a budget", () => {
    expect(renderChart().queryByTestId("chart-budget-line")).toBeNull();
    expect(
      renderChart({ budget: 0 }).queryByTestId("chart-budget-line"),
    ).toBeNull();
    expect(
      renderChart({ budget: Number.NaN }).queryByTestId("chart-budget-line"),
    ).toBeNull();
  });

  it("colors a period above the budget differently", () => {
    const screen = renderChart({ budget: 100 });
    const [monday, tuesday] = columns(screen);

    expect(monday?.backgroundColor).toBe(Colors.brand2);
    expect(tuesday?.backgroundColor).toBe(Colors.warning);
  });

  it("takes the color of a period above the budget from the screen", () => {
    const screen = renderChart({
      budget: 100,
      overBudgetColor: Colors.negative,
    });

    expect(columns(screen)[1]?.backgroundColor).toBe(Colors.negative);
  });

  it("does not count a spend at the budget as over it", () => {
    const screen = renderChart({ budget: 120 });

    expect(columns(screen)[1]?.backgroundColor).toBe(Colors.brand2);
  });

  it("draws no column for a period without a spend", () => {
    const [, , wednesday] = columns(renderChart());

    expect(wednesday).toBeNull();
  });

  it("lets one period stand out and the others step back", () => {
    const screen = renderChart({ selectedKey: "tue", onPressBar: jest.fn() });
    const [monday, tuesday, , thursday] = columns(screen);

    expect(tuesday?.opacity).toBeUndefined();
    expect(Number(monday?.opacity)).toBeLessThan(0.5);
    expect(Number(thursday?.opacity)).toBeLessThan(0.5);
    expect(
      screen
        .getAllByTestId("chart-bar")
        .map((bar) => bar.props.accessibilityState.selected),
    ).toEqual([false, true, false, false]);
  });

  it("dims no period while none is chosen", () => {
    const opacities = columns(renderChart())
      .filter((column) => column != null)
      .map((column) => column?.opacity);

    expect(opacities).toEqual([undefined, undefined, undefined]);
  });

  it("hands over the period of the column that was tapped", () => {
    const onPressBar = jest.fn();
    const screen = renderChart({ onPressBar });

    fireEvent.press(screen.getByRole("button", { name: "Tuesday, €120" }));

    expect(onPressBar).toHaveBeenCalledTimes(1);
    expect(onPressBar).toHaveBeenCalledWith("tue");
  });

  it("lets a period without a spend be tapped too", () => {
    const onPressBar = jest.fn();
    const screen = renderChart({ onPressBar });

    fireEvent.press(screen.getByRole("button", { name: "Wednesday, €0" }));

    expect(onPressBar).toHaveBeenCalledWith("wed");
  });

  it("reads the full name and sum of every period to VoiceOver where columns cannot be tapped", () => {
    const screen = renderChart();

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(
      screen
        .getAllByTestId("chart-bar")
        .map((bar) => [bar.props.accessible, bar.props.accessibilityLabel]),
    ).toEqual(WEEK.map((bar) => [true, bar.accessibilityLabel]));
  });

  it("makes the name of the running period stand out", () => {
    const screen = renderChart();

    expect(StyleSheet.flatten(screen.getByText("Thu").props.style).color).toBe(
      Colors.ink,
    );
    expect(StyleSheet.flatten(screen.getByText("Mon").props.style).color).toBe(
      Colors.ink3,
    );
  });

  it("shows an axis for a chart without any spend", () => {
    const screen = renderChart({
      bars: WEEK.map((bar) => ({ ...bar, value: 0 })),
    });

    expect(tickLabels(screen)).toEqual(["€0", "€1"]);
    expect(columns(screen)).toEqual([null, null, null, null]);
  });

  it("treats a refund that makes a period negative as no spend", () => {
    const screen = renderChart({
      bars: [{ ...WEEK[0], value: -30 }, WEEK[1]],
    });

    expect(columns(screen)[0]).toBeNull();
    expect(tickLabels(screen)[0]).toBe("€0");
  });

  it("keeps the axis labels readable but small at large text size settings", () => {
    const screen = renderChart();

    for (const label of ["€50", "Mon"]) {
      expect(screen.getAllByText(label)[0].props.maxFontSizeMultiplier).toBe(
        1.2,
      );
    }
  });
});
