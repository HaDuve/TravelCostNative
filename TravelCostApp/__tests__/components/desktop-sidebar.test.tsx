import * as React from "react";
import { fireEvent } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light", Heavy: "Heavy" },
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

import DesktopSidebar from "../../components/layout/DesktopSidebar";
import { renderWithAppProviders } from "../fixtures/app-providers";

const routes = [
  { key: "a", name: "RecentExpenses" },
  { key: "b", name: "Overview" },
];

function renderSidebar(defaultPrevented = false) {
  const navigation = {
    navigate: jest.fn(),
    emit: jest.fn(() => ({ defaultPrevented })),
  };
  const screen = renderWithAppProviders(
    <DesktopSidebar
      {...({
        state: { index: 0, routes },
        descriptors: {
          a: { options: { tabBarLabel: "Expenses" } },
          b: { options: { tabBarLabel: "Overview" } },
        },
        navigation,
      } as any)}
    />,
    { wrapNavigation: false, trip: { tripName: "Vietnam & Laos" } as any }
  );
  return { screen, navigation };
}

describe("DesktopSidebar", () => {
  it("names the budget and every tab, and marks the open one", () => {
    const { screen } = renderSidebar();

    expect(screen.getByText("Vietnam & Laos")).toBeTruthy();
    expect(screen.getByText("Expenses")).toBeTruthy();
    expect(screen.getByText("Overview")).toBeTruthy();
    expect(
      screen.getByTestId("desktop-sidebar-RecentExpenses").props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId("desktop-sidebar-Overview").props.accessibilityState
    ).toMatchObject({ selected: false });
  });

  it("switches tabs and opens settings", () => {
    const { screen, navigation } = renderSidebar();

    fireEvent.press(screen.getByTestId("desktop-sidebar-Overview"));
    expect(navigation.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: "tabPress", target: "b" })
    );
    expect(navigation.navigate).toHaveBeenCalledWith("Overview", undefined);

    fireEvent.press(screen.getByTestId("desktop-sidebar-settings"));
    expect(navigation.navigate).toHaveBeenCalledWith("Settings");
  });

  it("respects a prevented tab press", () => {
    const { screen, navigation } = renderSidebar(true);

    fireEvent.press(screen.getByTestId("desktop-sidebar-Overview"));
    expect(navigation.navigate).not.toHaveBeenCalled();
  });
});
