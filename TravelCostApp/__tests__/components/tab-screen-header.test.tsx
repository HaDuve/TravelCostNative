import * as React from "react";
import { processColor, StyleSheet, View } from "react-native";
import { render } from "@testing-library/react-native";

import TabScreenHeader, {
  type TabScreenHeaderProps,
} from "../../components/layout/TabScreenHeader";
import { Colors, withAlpha } from "../../constants/theme";
import { LayoutContext } from "../../store/layout-context";
import {
  PINNED_HEADER_FADE_HEIGHT,
  tripPeriodLayoutTokens,
} from "../../styles/trip-period-layout-tokens";
import { layoutFor } from "../../util/layout";

function renderHeader(
  props: Partial<TabScreenHeaderProps> = {},
  window = { width: 390, height: 844 },
) {
  return render(
    <LayoutContext.Provider value={layoutFor(window)}>
      <TabScreenHeader
        testID="header"
        titleTestID="header-title"
        title="Balances"
        {...props}
      />
    </LayoutContext.Provider>,
  );
}

describe("TabScreenHeader", () => {
  it("leads the tab with its title, which VoiceOver reads as a heading", () => {
    const screen = renderHeader();

    expect(screen.getByRole("header", { name: "Balances" })).toBeTruthy();
    expect(screen.getByTestId("header")).toHaveStyle({
      backgroundColor: Colors.canvas,
    });
  });

  it("names the Active trip in a small line above the title", () => {
    const screen = renderHeader({ metaLabel: "Japan 2026" });

    expect(screen.getByText("Japan 2026").props.numberOfLines).toBe(1);
  });

  it("has no small line without a name for it, but keeps its room", () => {
    const withMeta = renderHeader({ metaLabel: "Japan 2026" });
    const without = renderHeader();

    expect(without.queryByText("Japan 2026")).toBeNull();
    expect(without.getByTestId("header").children).toHaveLength(
      withMeta.getByTestId("header").children.length,
    );
  });

  it("shows the sync mark after the small line and round buttons after the title", () => {
    const screen = renderHeader({
      metaLabel: "Japan 2026",
      metaSlot: <View testID="sync-mark" />,
      trailing: <View testID="history-button" />,
    });

    expect(screen.getByTestId("sync-mark")).toBeTruthy();
    expect(screen.getByTestId("history-button")).toBeTruthy();
  });

  it("keeps a long title on one line by shrinking it", () => {
    const title = renderHeader({
      title: "Reisekostenabrechnung der ganzen Gruppe",
    }).getByTestId("header-title");

    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.adjustsFontSizeToFit).toBe(true);
    expect(title.props.minimumFontScale).toBeGreaterThanOrEqual(0.7);
  });

  it("limits how far the text size setting can enlarge the header", () => {
    const screen = renderHeader({ metaLabel: "Japan 2026" });

    expect(screen.getByTestId("header-title").props.maxFontSizeMultiplier).toBe(
      1.3,
    );
    expect(screen.getByText("Japan 2026").props.maxFontSizeMultiplier).toBe(
      1.3,
    );
  });

  it("lets what scrolls away under it fade into the ground instead of ending at an edge", () => {
    const screen = renderHeader();
    const fade = screen.getByTestId("header-fade");
    const style = StyleSheet.flatten(fade.props.style);

    // from the ground of the screen to nothing
    expect(fade.props.colors).toEqual([
      processColor(Colors.canvas),
      processColor(withAlpha(Colors.canvas, 0)),
    ]);
    // below the header, by its own height in points
    expect(style.position).toBe("absolute");
    expect(style.height).toBe(PINNED_HEADER_FADE_HEIGHT);
    expect(style.bottom).toBe(-PINNED_HEADER_FADE_HEIGHT);
    // over the list that follows, and never in the way of a tap on it
    expect(screen.getByTestId("header")).toHaveStyle({ zIndex: 1 });
    expect(fade.props.pointerEvents).toBe("none");
  });

  it("has the measures of the header of Expenses and Overview, so the title stays put from tab to tab", () => {
    for (const window of [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 820, height: 1180 },
      { width: 1512, height: 945 },
    ]) {
      const tokens = tripPeriodLayoutTokens(layoutFor(window));
      const screen = renderHeader({}, window);

      expect(screen.getByTestId("header")).toHaveStyle(tokens.container);
      expect(
        StyleSheet.flatten(screen.getByTestId("header-title").props.style)
          .fontSize,
      ).toBe(tokens.titleFontSize);
    }
  });
});
