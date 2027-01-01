import * as React from "react";
import { StyleSheet, Text } from "react-native";

import ModalFooter from "../../components/UI/ModalFooter";
import { Colors } from "../../constants/theme";
import { layoutFor } from "../../util/layout";
import { renderWithAppProviders } from "../fixtures/app-providers";

function mockWindow(width: number, height: number) {
  jest
    .spyOn(jest.requireActual("react-native"), "useWindowDimensions")
    .mockReturnValue({ width, height, scale: 2, fontScale: 1 });
  return layoutFor({ width, height });
}

function renderFooter(bottomInset: number) {
  const screen = renderWithAppProviders(
    <ModalFooter testID="footer">
      <Text>Save</Text>
    </ModalFooter>,
    {
      wrapNavigation: false,
      safeAreaInsets: { top: 0, left: 0, right: 0, bottom: bottomInset },
    },
  );
  return {
    screen,
    style: StyleSheet.flatten(screen.getByTestId("footer").props.style),
  };
}

describe("ModalFooter", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("holds its action on the color of the page, under a hairline", () => {
    mockWindow(390, 844);
    const { screen, style } = renderFooter(34);

    expect(screen.getByText("Save")).toBeTruthy();
    expect(style.backgroundColor).toBe(Colors.canvas);
    expect(style.borderTopWidth).toBe(StyleSheet.hairlineWidth);
  });

  it("keeps clear of the home indicator", () => {
    mockWindow(390, 844);

    expect(renderFooter(34).style.paddingBottom).toBe(34);
  });

  it("keeps its own padding on a device without a home indicator", () => {
    const layout = mockWindow(375, 667);

    expect(renderFooter(0).style.paddingBottom).toBe(layout.space(2));
  });

  it("stands at the gutter of the page on every size of screen", () => {
    for (const [width, height] of [
      [390, 844],
      [820, 1180],
      [1512, 945],
    ]) {
      const layout = mockWindow(width, height);
      const { style } = renderFooter(0);

      expect(style.paddingHorizontal).toBe(layout.space(3));
      expect(style.paddingTop).toBe(layout.space(2));
    }
  });
});
