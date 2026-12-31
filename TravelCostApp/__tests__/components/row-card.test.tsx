import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { render } from "@testing-library/react-native";

import RowCard, {
  ROW_SEPARATOR_INSET,
  rowPosition,
  type RowPosition,
} from "../../components/UI/RowCard";
import { Colors, Radius } from "../../constants/theme";
import { LayoutContext } from "../../store/layout-context";
import { layoutFor } from "../../util/layout";

type Flat = Record<string, unknown>;

function renderRow(
  position?: RowPosition,
  separatorInset?: number,
  window = { width: 390, height: 844 },
) {
  const screen = render(
    <LayoutContext.Provider value={layoutFor(window)}>
      <RowCard position={position} separatorInset={separatorInset}>
        <Text>Dinner</Text>
      </RowCard>
    </LayoutContext.Provider>,
  );
  const [card, ...inner] = screen
    .UNSAFE_getAllByType(View)
    .map((view) => (StyleSheet.flatten(view.props.style) ?? {}) as Flat);
  const separator = inner.find(
    (style) => style.height === StyleSheet.hairlineWidth,
  );
  return { screen, card, separator };
}

describe("rowPosition", () => {
  it("is the only row of a group of one", () => {
    expect(rowPosition(0, 1)).toBe("only");
    expect(rowPosition(0, 0)).toBe("only");
  });

  it("is first, middle or last in a longer group", () => {
    expect([0, 1, 2, 3].map((index) => rowPosition(index, 4))).toEqual([
      "first",
      "middle",
      "middle",
      "last",
    ]);
    expect([0, 1].map((index) => rowPosition(index, 2))).toEqual([
      "first",
      "last",
    ]);
  });
});

describe("RowCard", () => {
  it("is a whole card around a single row", () => {
    const { card, separator, screen } = renderRow("only");

    expect(screen.getByText("Dinner")).toBeTruthy();
    expect(card.backgroundColor).toBe(Colors.surface);
    expect(card.borderTopLeftRadius).toBe(Radius.lg);
    expect(card.borderTopRightRadius).toBe(Radius.lg);
    expect(card.borderBottomLeftRadius).toBe(Radius.lg);
    expect(card.borderBottomRightRadius).toBe(Radius.lg);
    expect(separator).toBeUndefined();
  });

  it("is a whole card when it is not told where the row stands", () => {
    const { card, separator } = renderRow();

    expect(card.borderTopLeftRadius).toBe(Radius.lg);
    expect(card.borderBottomLeftRadius).toBe(Radius.lg);
    expect(separator).toBeUndefined();
  });

  it("rounds the top of the first row and draws a line below it", () => {
    const { card, separator } = renderRow("first");

    expect(card.borderTopLeftRadius).toBe(Radius.lg);
    expect(card.borderBottomLeftRadius).toBeUndefined();
    expect(separator).toBeDefined();
  });

  it("keeps a row in the middle square, with a line below it", () => {
    const { card, separator } = renderRow("middle");

    expect(card.borderTopLeftRadius).toBeUndefined();
    expect(card.borderBottomLeftRadius).toBeUndefined();
    expect(separator).toBeDefined();
  });

  it("rounds the bottom of the last row and draws no line below it", () => {
    const { card, separator } = renderRow("last");

    expect(card.borderTopLeftRadius).toBeUndefined();
    expect(card.borderBottomLeftRadius).toBe(Radius.lg);
    expect(separator).toBeUndefined();
  });

  it("starts the line under the text of the row, not under its icon", () => {
    expect(renderRow("first").separator?.left).toBe(ROW_SEPARATOR_INSET);
    expect(renderRow("first", 16).separator?.left).toBe(16);
    expect(renderRow("first").separator?.right).toBe(0);
  });

  it("clips what a swipe uncovers to the card", () => {
    expect(renderRow("only").card.overflow).toBe("hidden");
  });

  it("stands at the gutter of the page on every size of screen", () => {
    for (const window of [
      { width: 390, height: 844 },
      { width: 820, height: 1180 },
      { width: 1512, height: 945 },
    ]) {
      expect(renderRow("only", undefined, window).card.marginHorizontal).toBe(
        layoutFor(window).space(3),
      );
    }
  });
});
