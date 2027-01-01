import * as React from "react";
import { StyleSheet, View } from "react-native";
import { render, within } from "@testing-library/react-native";

import MeterBar from "../../components/charts/MeterBar";
import ShareBar from "../../components/charts/ShareBar";
import { Colors, DataColors } from "../../constants/theme";

const [BLUE, ORANGE, AQUA] = DataColors;

type Screen = ReturnType<typeof render>;

/** The styles of the views inside the one with the testID, in their order. */
function partsOf(screen: Screen, testID: string) {
  return within(screen.getByTestId(testID))
    .UNSAFE_queryAllByType(View)
    .map((view) => StyleSheet.flatten(view.props.style) ?? {});
}

describe("MeterBar", () => {
  const fill = (progress: number, color?: string) =>
    partsOf(
      render(<MeterBar testID="meter" progress={progress} color={color} />),
      "meter",
    );

  it("fills the share of the track that is used", () => {
    const [part, ...rest] = fill(0.5, ORANGE);

    expect(part.width).toBe("50%");
    expect(part.backgroundColor).toBe(ORANGE);
    expect(rest).toHaveLength(0);
  });

  it("is full at the limit and stays full above it", () => {
    expect(fill(1)[0].width).toBe("100%");
    expect(fill(1.8)[0].width).toBe("100%");
  });

  it("is empty at nothing, below nothing and without a number", () => {
    expect(fill(0)).toHaveLength(0);
    expect(fill(-0.2)).toHaveLength(0);
    expect(fill(Number.NaN)).toHaveLength(0);
    expect(fill(Number.POSITIVE_INFINITY)).toHaveLength(0);
  });

  it("shows a sliver as a dot", () => {
    const [part] = fill(0.001);

    expect(part.minWidth).toBe(part.height);
    expect(Number(part.borderRadius)).toBe(Number(part.height) / 2);
  });

  it("is teal on a gray track unless it is given a color", () => {
    const screen = render(<MeterBar testID="meter" progress={0.3} />);

    expect(partsOf(screen, "meter")[0].backgroundColor).toBe(Colors.brand2);
    expect(
      StyleSheet.flatten(screen.getByTestId("meter").props.style)
        .backgroundColor,
    ).toBe(Colors.sunken);
  });
});

describe("ShareBar", () => {
  const renderBar = (
    segments: React.ComponentProps<typeof ShareBar>["segments"],
  ) =>
    render(
      <ShareBar
        testID="shares"
        segments={segments}
        accessibilityLabel="Food 60%, Transport 30%, Other 10%"
      />,
    );

  it("draws every part as wide as its share, in the given order", () => {
    const parts = partsOf(
      renderBar([
        { key: "food", value: 60, color: ORANGE },
        { key: "transport", value: 30, color: AQUA },
        { key: "flights", value: 10, color: BLUE },
      ]),
      "shares",
    );

    expect(parts.map((part) => [part.flexGrow, part.backgroundColor])).toEqual([
      [60, ORANGE],
      [30, AQUA],
      [10, BLUE],
    ]);
  });

  it("lets the card show through between two parts", () => {
    const screen = renderBar([
      { key: "food", value: 60, color: ORANGE },
      { key: "transport", value: 40, color: AQUA },
    ]);

    expect(
      StyleSheet.flatten(screen.getByTestId("shares").props.style).gap,
    ).toBe(2);
  });

  it("leaves out parts without a positive amount", () => {
    const parts = partsOf(
      renderBar([
        { key: "food", value: 60, color: ORANGE },
        { key: "refund", value: -20, color: AQUA },
        { key: "nothing", value: 0, color: BLUE },
      ]),
      "shares",
    );

    expect(parts.map((part) => part.backgroundColor)).toEqual([ORANGE]);
  });

  it("draws the parts that are too thin to see as one gray rest at the end", () => {
    const parts = partsOf(
      renderBar([
        { key: "food", value: 980, color: ORANGE },
        { key: "tips", value: 12, color: AQUA },
        { key: "stamps", value: 8, color: BLUE },
      ]),
      "shares",
    );

    expect(parts.map((part) => [part.flexGrow, part.backgroundColor])).toEqual([
      [980, ORANGE],
      [20, Colors.ink4],
    ]);
  });

  it("is nothing when there is nothing to share", () => {
    const screen = renderBar([{ key: "food", value: 0, color: ORANGE }]);

    expect(screen.queryByTestId("shares")).toBeNull();
    expect(renderBar([]).queryByTestId("shares")).toBeNull();
  });

  it("reads to VoiceOver as one picture with the shares in words", () => {
    const screen = renderBar([{ key: "food", value: 60, color: ORANGE }]);
    const bar = screen.getByTestId("shares");

    expect(bar.props.accessible).toBe(true);
    expect(bar.props.accessibilityRole).toBe("image");
    expect(bar.props.accessibilityLabel).toBe(
      "Food 60%, Transport 30%, Other 10%",
    );
  });
});
