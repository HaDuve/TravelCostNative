import { Dimensions } from "react-native";

import { layoutFor } from "../../util/layout";
import { tripPeriodLayoutTokens } from "../../styles/trip-period-layout-tokens";

function tokensAt(width: number, height: number) {
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width, height, scale: 3, fontScale: 1 });
  const layout = layoutFor({ width, height });
  return { layout, tokens: tripPeriodLayoutTokens(layout) };
}

describe("tripPeriodLayoutTokens", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("gives a phone a 28 point title inside the page gutter, with the switch below it", () => {
    const { layout, tokens } = tokensAt(390, 844);

    expect(tokens.isCompact).toBe(false);
    expect(tokens.titleFontSize).toBe(28);
    expect(tokens.gutter).toBe(layout.space(3));
    expect(tokens.container).toEqual({
      paddingHorizontal: layout.space(3),
      paddingTop: layout.space(2),
      paddingBottom: layout.space(2),
    });
    expect(tokens.titleRow.minHeight).toBe(44);
    expect(tokens.titleRow.gap).toBe(layout.space(2));
    expect(tokens.periodHeaderRow.marginTop).toBe(layout.space(2));
  });

  it("saves height on a phone that lies on its side", () => {
    const { layout, tokens } = tokensAt(844, 390);

    expect(tokens.isCompact).toBe(true);
    expect(tokens.titleFontSize).toBe(22);
    expect(tokens.container.paddingTop).toBe(layout.space(1));
    expect(tokens.container.paddingBottom).toBe(layout.space(1));
    expect(tokens.periodHeaderRow.marginTop).toBe(0);
  });

  it.each([
    [820, 1180],
    [1194, 834],
    [1512, 945],
  ])("keeps the full header at %dx%d", (width, height) => {
    expect(tokensAt(width, height).tokens.isCompact).toBe(false);
  });

  it("caps the period switch at the width of a control", () => {
    const { layout, tokens } = tokensAt(1194, 834);

    expect(tokens.periodHeaderRow.maxWidth).toBe(layout.controlMaxWidth);
    expect(tokens.periodHeaderRow.width).toBe("100%");
  });

  it.each([
    [390, 844],
    [844, 390],
    [736, 414],
    [1194, 834],
  ])("pulls no line over another one at %dx%d", (width, height) => {
    const { tokens } = tokensAt(width, height);

    expect(tokens.periodDateHeader.marginBottom).toBeGreaterThanOrEqual(0);
    expect(tokens.periodHeaderRow.marginTop).toBeGreaterThanOrEqual(0);
    expect(tokens.container.paddingTop).toBeGreaterThanOrEqual(0);
    expect(tokens.container.paddingBottom).toBeGreaterThanOrEqual(0);
  });
});
