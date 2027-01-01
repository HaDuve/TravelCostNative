import * as React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";

let mockBottom = 34;
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: mockBottom, left: 0, right: 0 }),
}));

import BottomInset from "../../components/layout/BottomInset";
import { GlobalStyles } from "../../constants/styles";
import { Colors } from "../../constants/theme";
import { AuthContext } from "../../store/auth-context";
import { LayoutContext } from "../../store/layout-context";
import { layoutFor, SIDEBAR_WIDTH } from "../../util/layout";

function renderInset(width: number, height: number, isAuthenticated = true) {
  return render(
    <AuthContext.Provider value={{ isAuthenticated } as any}>
      <LayoutContext.Provider value={layoutFor({ width, height })}>
        <BottomInset />
      </LayoutContext.Provider>
    </AuthContext.Provider>
  );
}

describe("BottomInset", () => {
  beforeEach(() => {
    mockBottom = 34;
  });

  it("continues the tab bar on a phone", () => {
    const screen = renderInset(390, 844);
    expect(
      StyleSheet.flatten(screen.getByTestId("bottom-inset").props.style)
    ).toMatchObject({
      height: 34,
      backgroundColor: Colors.surface,
    });
    expect(screen.queryByTestId("bottom-inset-sidebar")).toBeNull();
  });

  it("continues the sidebar and the page next to it on a 13-inch iPad", () => {
    const screen = renderInset(1376, 1032);
    expect(
      StyleSheet.flatten(screen.getByTestId("bottom-inset").props.style)
        .backgroundColor
    ).toBe(GlobalStyles.colors.backgroundColor);
    expect(
      StyleSheet.flatten(screen.getByTestId("bottom-inset-sidebar").props.style)
        .width
    ).toBe(SIDEBAR_WIDTH);
  });

  it("draws no sidebar before the login", () => {
    const screen = renderInset(1376, 1032, false);
    expect(screen.queryByTestId("bottom-inset-sidebar")).toBeNull();
  });

  it("draws nothing without a bottom safe area, as on a Mac", () => {
    mockBottom = 0;
    expect(renderInset(1512, 945).toJSON()).toBeNull();
  });
});
