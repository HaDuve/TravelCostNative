import * as React from "react";
import { StyleSheet, View } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import * as Haptics from "expo-haptics";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import AppTabBar, {
  TAB_BAR_HEIGHT,
  TAB_ICON_SIZE,
} from "../../components/layout/AppTabBar";
import { Colors, TOUCH_TARGET } from "../../constants/theme";

type IconProps = { focused: boolean; color: string; size: number };

const TABS = [
  { name: "RecentExpenses", title: "Expenses" },
  { name: "Overview", title: "Overview" },
  { name: "Financial", title: "Balances" },
  { name: "Profile", title: "Profile" },
];

function renderBar({
  index = 0,
  defaultPrevented = false,
  options = {},
}: {
  index?: number;
  defaultPrevented?: boolean;
  options?: Record<string, object>;
} = {}) {
  const emit = jest.fn(() => ({ defaultPrevented }));
  const navigate = jest.fn();
  const icons: Record<string, IconProps> = {};
  const routes = TABS.map(({ name }) => ({
    key: `${name}-key`,
    name,
    params: name === "Overview" ? { view: "graph" } : undefined,
  }));
  const descriptors = Object.fromEntries(
    TABS.map(({ name, title }) => [
      `${name}-key`,
      {
        options: {
          title,
          tabBarIcon: (props: IconProps) => {
            icons[name] = props;
            return <View testID={`icon-of-${name}`} />;
          },
          ...options[name],
        },
      },
    ]),
  );
  const props = {
    state: { index, routes },
    descriptors,
    navigation: { emit, navigate },
  } as unknown as BottomTabBarProps;

  return { screen: render(<AppTabBar {...props} />), emit, navigate, icons };
}

describe("AppTabBar", () => {
  beforeEach(() => {
    jest.mocked(Haptics.impactAsync).mockClear();
  });

  it("makes a long name a little smaller before it cuts it, in the room of its tab", () => {
    const { screen } = renderBar({
      options: { Overview: { tabBarLabel: "Vue d'ensemble" } },
    });

    const label = screen.getByText("Vue d'ensemble");
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.minimumFontScale).toBeGreaterThanOrEqual(0.8);
    // the name is as wide as its tab, so that "fits" means "fits the tab"
    expect(StyleSheet.flatten(label.props.style)).toMatchObject({
      alignSelf: "stretch",
      textAlign: "center",
    });
  });

  it("shows every tab with its icon and its name", () => {
    const { screen } = renderBar();

    expect(screen.getByTestId("app-tab-bar").props.accessibilityRole).toBe(
      "tablist",
    );
    expect(
      screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel),
    ).toEqual(["Expenses", "Overview", "Balances", "Profile"]);
    for (const { name, title } of TABS) {
      expect(screen.getByTestId(`icon-of-${name}`)).toBeTruthy();
      expect(screen.getByText(title)).toBeTruthy();
    }
  });

  it("tells VoiceOver which tab is open and draws it in the brand color", () => {
    const { screen, icons } = renderBar({ index: 2 });

    expect(
      screen
        .getAllByRole("tab")
        .map((tab) => tab.props.accessibilityState.selected),
    ).toEqual([false, false, true, false]);
    expect(icons.Financial).toEqual({
      focused: true,
      color: Colors.brand,
      size: TAB_ICON_SIZE,
    });
    expect(icons.Profile.color).toBe(Colors.ink3);
    expect(
      StyleSheet.flatten(screen.getByText("Balances").props.style).color,
    ).toBe(Colors.brand);
    expect(
      StyleSheet.flatten(screen.getByText("Profile").props.style).color,
    ).toBe(Colors.ink3);
  });

  it("opens another tab on a tap, with a light tap of the Taptic Engine", () => {
    const { screen, emit, navigate } = renderBar();

    fireEvent.press(screen.getByTestId("tab-Overview"));

    expect(emit).toHaveBeenCalledWith({
      type: "tabPress",
      target: "Overview-key",
      canPreventDefault: true,
    });
    expect(navigate).toHaveBeenCalledWith("Overview", { view: "graph" });
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it("tells the open tab about a tap on it and goes nowhere", () => {
    const { screen, emit, navigate } = renderBar({ index: 1 });

    fireEvent.press(screen.getByTestId("tab-Overview"));

    expect(emit).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  it("stays where it is when a tab takes the tap for itself", () => {
    const { screen, navigate } = renderBar({ defaultPrevented: true });

    fireEvent.press(screen.getByTestId("tab-Profile"));

    expect(navigate).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  it("passes a long press on to the tab", () => {
    const { screen, emit, navigate } = renderBar();

    fireEvent(screen.getByTestId("tab-Financial"), "longPress");

    expect(emit).toHaveBeenCalledWith({
      type: "tabLongPress",
      target: "Financial-key",
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  it("names a tab by its tab label, else by its title, else by its route", () => {
    const { screen } = renderBar({
      options: {
        RecentExpenses: { tabBarLabel: "Spending" },
        Profile: { title: undefined },
      },
    });

    expect(
      screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel),
    ).toEqual(["Spending", "Overview", "Balances", "Profile"]);
  });

  it("keeps the names at one size, whatever the text size setting is", () => {
    const { screen } = renderBar();
    const label = screen.getByText("Expenses");

    expect(label.props.allowFontScaling).toBe(false);
    expect(label.props.numberOfLines).toBe(1);
  });

  it("gives every tab the whole height of the bar and an equal share of its width", () => {
    const { screen } = renderBar();

    expect(TAB_BAR_HEIGHT).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(screen.getByTestId("app-tab-bar")).toHaveStyle({
      flexDirection: "row",
      height: TAB_BAR_HEIGHT,
      backgroundColor: Colors.surface,
    });
    for (const tab of screen.getAllByRole("tab")) {
      expect(StyleSheet.flatten(tab.props.style).flex).toBe(1);
    }
  });
});
