import * as React from "react";
import { StyleSheet } from "react-native";
import * as Progress from "react-native-progress";

import CategoryProgressBar from "../../components/ExpensesOutput/ExpenseStatistics/CategoryProgressBar";
import { LayoutContext } from "../../store/layout-context";
import { layoutFor } from "../../util/layout";
import { renderWithAppProviders } from "../fixtures/app-providers";

function renderBar(width: number, height: number) {
  return renderWithAppProviders(
    <LayoutContext.Provider value={layoutFor({ width, height })}>
      <CategoryProgressBar
        cat="food"
        color="#d4703f"
        totalCost={100}
        catCost={40}
        iconOverride={undefined}
        iconJSXOverride={undefined}
      />
    </LayoutContext.Provider>,
    { wrapNavigation: false }
  );
}

describe("CategoryProgressBar", () => {
  it("puts name and amount at the two ends of the bar on a phone", () => {
    const screen = renderBar(390, 844);
    const barWidth = screen.UNSAFE_getByType(Progress.Bar).props.width;

    expect(barWidth).toBeGreaterThan(0);
    expect(
      StyleSheet.flatten(screen.getByTestId("category-title-row").props.style)
        .width
    ).toBe(barWidth);
  });

  it.each([
    ["a desktop window", 1512, 945],
    ["an iPad", 834, 1194],
  ])("stretches both across the card on %s", (_name, width, height) => {
    const screen = renderBar(width, height);
    const style = StyleSheet.flatten(
      screen.getByTestId("category-title-row").props.style
    );

    expect(screen.UNSAFE_getByType(Progress.Bar).props.width).toBeNull();
    expect(style.alignSelf).toBe("stretch");
    expect(style.width).toBeUndefined();
  });
});
