import { Dimensions } from "react-native";

import { layoutFor } from "../../util/layout";
import {
  expenseListMetrics,
  expenseListRowLayoutTokens,
} from "../../styles/expense-list-row-layout-tokens";
import { constantScale, dynamicScale } from "../../util/scalingUtil";

describe("expenseListMetrics", () => {
  const mockWindow = (width: number, height: number) =>
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width, height, scale: 2, fontScale: 1 });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps tablet rows and headers compact instead of growing with the screen", () => {
    mockWindow(1032, 1376);
    const metrics = expenseListMetrics(layoutFor({ width: 1032, height: 1376 }));

    expect(metrics.rowHeight).toBeGreaterThanOrEqual(56);
    expect(metrics.rowHeight).toBeLessThanOrEqual(80);
    expect(metrics.headerHeight).toBeGreaterThanOrEqual(32);
    expect(metrics.headerHeight).toBeLessThanOrEqual(48);
    expect(metrics.paddingLeft).toBe(20);
    expect(metrics.paddingRight).toBe(20);
  });

  it("uses the drawn row height for tablet scroll offsets", () => {
    mockWindow(1194, 834);
    const metrics = expenseListMetrics(layoutFor({ width: 1194, height: 834 }));

    expect(metrics.rowOffset).toBe(metrics.rowHeight);
  });

  it("leaves the phone sizes alone", () => {
    mockWindow(390, 844);
    const metrics = expenseListMetrics(layoutFor({ width: 390, height: 844 }));

    expect(metrics.rowHeight).toBe(constantScale(55));
    expect(metrics.rowOffset).toBe(dynamicScale(55, true));
    expect(metrics.headerHeight).toBe(dynamicScale(32, true));
    expect(metrics.paddingLeft).toBe(dynamicScale(16));
  });
});

describe("expense-list-row-layout-tokens", () => {
  it("does not inflate ledger row height on wide landscape", () => {
    const layout = layoutFor({ width: 1194, height: 834 });
    const tokens = expenseListRowLayoutTokens(layout, "ledger");

    expect(tokens.rowShell.height).toBeUndefined();
    expect(tokens.rowShell.minHeight).toBe(expenseListMetrics(layout).rowHeight);
    expect(tokens.rowShell.justifyContent).toBe("flex-start");
    expect(tokens.rowShell.gap).toBe(layout.space(2));
  });

  it("keeps phone ledger rows compact with a fixed height", () => {
    const layout = layoutFor({ width: 390, height: 844 });
    const tokens = expenseListRowLayoutTokens(layout, "ledger");

    expect(tokens.rowShell.height).toBe(constantScale(55, 0.5));
    expect(tokens.rowShell.justifyContent).toBe("space-between");
  });

  it("right-aligns the amount column inside grouped wide ledger rows", () => {
    const layout = layoutFor({ width: 1194, height: 834 });
    const tokens = expenseListRowLayoutTokens(layout, "ledger");

    expect(tokens.amountColumn.marginLeft).toBe("auto");
  });

  it("keeps the flag and traveller slots small on tablets so the Description gets the row", () => {
    const layout = layoutFor({ width: 1032, height: 1376 });
    const tokens = expenseListRowLayoutTokens(layout, "ledger");

    expect(tokens.flagSlot).toEqual({
      width: constantScale(50, 0.5),
      height: undefined,
    });
    expect(tokens.travellerSlot?.width).toBe(constantScale(55, 0.5));
    expect(tokens.amountColumn.width).toBe(constantScale(104, 0.5));
  });

  it("leaves the phone flag and traveller slots alone", () => {
    const layout = layoutFor({ width: 390, height: 844 });
    const tokens = expenseListRowLayoutTokens(layout, "ledger");

    expect(tokens.flagSlot).toBeUndefined();
    expect(tokens.travellerSlot).toBeUndefined();
  });

  it("uses flex columns for template picker rows without landscape height hacks", () => {
    const layout = layoutFor({ width: 1194, height: 834 });
    const tokens = expenseListRowLayoutTokens(layout, "templatePicker");

    expect(tokens.rowShell.height).toBeUndefined();
    expect(tokens.rowShell.minHeight).toBe(constantScale(72, 0.5));
    expect(dynamicScale(100, true)).not.toBe(tokens.rowShell.minHeight);
  });

  it("groups medium tablet landscape ledger rows with layout spacing", () => {
    const layout = layoutFor({ width: 736, height: 414 });
    const tokens = expenseListRowLayoutTokens(layout, "ledger");

    expect(tokens.rowShell.height).toBeUndefined();
    expect(tokens.rowShell.justifyContent).toBe("flex-start");
    expect(tokens.rowShell.minHeight).toBe(expenseListMetrics(layout).rowHeight);
    expect(tokens.rowShell.gap).toBe(layout.space(2));
    expect(tokens.amountColumn.marginLeft).toBe("auto");
  });

  it("uses layout spacing for template picker padding on medium breakpoints", () => {
    const layout = layoutFor({ width: 736, height: 414 });
    const tokens = expenseListRowLayoutTokens(layout, "templatePicker");

    expect(tokens.rowShell.paddingVertical).toBe(layout.space(2));
  });
});
