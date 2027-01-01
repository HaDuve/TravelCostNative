import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { render } from "@testing-library/react-native";

import TabPage from "../../components/layout/TabPage";
import { Colors } from "../../constants/theme";
import { layoutFor } from "../../util/layout";

function pageAt(width: number, height: number, isMac = false) {
  const screen = render(
    <TabPage layout={layoutFor({ width, height }, isMac)} testID="page">
      <Text>Balances</Text>
    </TabPage>,
  );
  return {
    screen,
    style: StyleSheet.flatten(screen.getByTestId("page").props.style) as Record<
      string,
      unknown
    >,
  };
}

describe("TabPage", () => {
  it.each([
    ["a phone", 390, 844],
    ["a phone on its side", 844, 390],
    ["an iPad", 820, 1180],
  ])("is as wide as the screen on %s", (_name, width, height) => {
    const { style } = pageAt(width, height);

    expect(style.width).toBe("100%");
    // the screen is narrower than content may get
    expect(style.maxWidth).toBeGreaterThan(width);
    expect(style.paddingHorizontal).toBeUndefined();
  });

  it("centers the page on an iPad on its side, at the width content may get", () => {
    const { style } = pageAt(1180, 820);

    expect(style).toMatchObject({ maxWidth: 960, alignSelf: "center" });
    expect(style.paddingHorizontal).toBeUndefined();
  });

  it.each([
    ["a 13 inch iPad on its side", 1376, 1032, false],
    ["a Mac window", 1512, 945, true],
    ["a small Mac window", 1040, 700, true],
  ])(
    "fills the room next to the sidebar on %s",
    (_name, width, height, isMac) => {
      const { style } = pageAt(width, height, isMac);

      expect(style).toMatchObject({ maxWidth: 1440, paddingHorizontal: 24 });
    },
  );

  it("stays centered in a window that is wider than the page gets", () => {
    const { style } = pageAt(2560, 1440, true);

    expect(style).toMatchObject({ maxWidth: 1440, alignSelf: "center" });
  });

  it("paints the window beside the page in the color of the page", () => {
    const { screen } = pageAt(1180, 820);
    const [window] = screen.UNSAFE_getAllByType(View);

    expect(StyleSheet.flatten(window.props.style)).toMatchObject({
      flex: 1,
      backgroundColor: Colors.canvas,
    });
  });

  it("takes a style for the page, to stand columns side by side", () => {
    const screen = render(
      <TabPage
        layout={layoutFor({ width: 1512, height: 945 }, true)}
        testID="page"
        style={{ flexDirection: "row", gap: 24 }}
      >
        <Text>List</Text>
        <Text>Breakdown</Text>
      </TabPage>,
    );

    expect(
      StyleSheet.flatten(screen.getByTestId("page").props.style),
    ).toMatchObject({ flexDirection: "row", gap: 24, maxWidth: 1440 });
    expect(screen.getByText("List")).toBeTruthy();
    expect(screen.getByText("Breakdown")).toBeTruthy();
  });
});
