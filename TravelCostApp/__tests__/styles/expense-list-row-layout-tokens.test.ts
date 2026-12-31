import { Dimensions } from "react-native";

import { ROW_SEPARATOR_INSET } from "../../components/UI/RowCard";
import { Radius } from "../../constants/theme";
import { layoutFor } from "../../util/layout";
import {
  expenseListMetrics,
  expenseListRowLayoutTokens,
} from "../../styles/expense-list-row-layout-tokens";

const mockWindow = (width: number, height: number) =>
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width, height, scale: 2, fontScale: 1 });

afterEach(() => {
  jest.restoreAllMocks();
});

describe("expenseListMetrics", () => {
  it("gives a phone 64 point rows under 40 point headers", () => {
    mockWindow(390, 844);
    const layout = layoutFor({ width: 390, height: 844 });
    const metrics = expenseListMetrics(layout);

    expect(metrics.rowHeight).toBe(64);
    expect(metrics.headerHeight).toBe(40);
    expect(metrics.selectionBarHeight).toBe(52);
    expect(metrics.paddingLeft).toBe(layout.space(3));
    expect(metrics.paddingRight).toBe(layout.space(3));
    expect(metrics.groupRadius).toBe(Radius.lg);
  });

  it("gives an 11-inch iPad a fifth more, instead of growing with the screen", () => {
    mockWindow(834, 1194);
    const layout = layoutFor({ width: 834, height: 1194 });
    const metrics = expenseListMetrics(layout);

    expect(metrics.rowHeight).toBe(77);
    expect(metrics.headerHeight).toBe(48);
    expect(metrics.paddingLeft).toBe(layout.space(3));
    expect(metrics.paddingRight).toBe(layout.space(3));
  });

  it("gives a 13-inch iPad the tenth more of the desktop layout", () => {
    mockWindow(1032, 1376);
    const metrics = expenseListMetrics(layoutFor({ width: 1032, height: 1376 }));

    expect(metrics.rowHeight).toBe(70);
    expect(metrics.headerHeight).toBe(44);
  });

  it("keeps phone rows on a phone that lies on its side", () => {
    mockWindow(844, 390);
    const metrics = expenseListMetrics(layoutFor({ width: 844, height: 390 }));

    expect(metrics.rowHeight).toBe(64);
  });

  it.each([
    [390, 844],
    [1194, 834],
    [1032, 1376],
  ])("uses the drawn row height for scroll offsets at %dx%d", (width, height) => {
    mockWindow(width, height);
    const metrics = expenseListMetrics(layoutFor({ width, height }));

    expect(metrics.rowOffset).toBe(metrics.rowHeight);
  });
});

describe("expenseListRowLayoutTokens", () => {
  it.each([
    [390, 844],
    [736, 414],
    [1194, 834],
  ])(
    "draws ledger rows at one fixed height at %dx%d, so the list can compute its offsets",
    (width, height) => {
      mockWindow(width, height);
      const layout = layoutFor({ width, height });
      const tokens = expenseListRowLayoutTokens(layout, "ledger");
      const { rowHeight } = expenseListMetrics(layout);

      expect(tokens.rowShell.height).toBe(rowHeight);
      expect(tokens.rowShell.minHeight).toBe(rowHeight);
      expect(tokens.rowShell.paddingVertical).toBe(0);
      expect(tokens.descriptionLines).toBe(1);
    },
  );

  it("lets a template row grow, to show its Description on two lines", () => {
    mockWindow(390, 844);
    const layout = layoutFor({ width: 390, height: 844 });
    const tokens = expenseListRowLayoutTokens(layout, "templatePicker");

    expect(tokens.rowShell.height).toBeUndefined();
    expect(tokens.rowShell.minHeight).toBe(68);
    expect(tokens.rowShell.paddingVertical).toBe(10);
    expect(tokens.descriptionLines).toBe(2);
  });

  it.each(["ledger", "templatePicker"] as const)(
    "lays a %s row out as chip, text and amount on one centered line",
    (variant) => {
      mockWindow(390, 844);
      const tokens = expenseListRowLayoutTokens(
        layoutFor({ width: 390, height: 844 }),
        variant,
      );

      expect(tokens.rowShell.flexDirection).toBe("row");
      expect(tokens.rowShell.alignItems).toBe("center");
      expect(tokens.rowShell.gap).toBe(12);
      expect(tokens.rowShell.paddingHorizontal).toBe(14);
      expect(tokens.chipSize).toBe(40);
    },
  );

  it("keeps the amount at the right edge and leaves the Description most of the row", () => {
    const tokens = expenseListRowLayoutTokens(
      layoutFor({ width: 390, height: 844 }),
      "ledger",
    );

    expect(tokens.amountColumn).toEqual({
      flexShrink: 0,
      maxWidth: "42%",
      alignItems: "flex-end",
    });
  });

  it("starts the line between two rows under the text, not under the chip", () => {
    const tokens = expenseListRowLayoutTokens(
      layoutFor({ width: 390, height: 844 }),
      "ledger",
    );

    expect(tokens.separatorInset).toBe(ROW_SEPARATOR_INSET);
    expect(ROW_SEPARATOR_INSET).toBeGreaterThanOrEqual(
      tokens.rowShell.paddingHorizontal + tokens.chipSize + tokens.rowShell.gap,
    );
  });
});
