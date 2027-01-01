import * as React from "react";
import { Dimensions, FlatList, StyleSheet } from "react-native";
import { within } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useFocusEffect: jest.fn(),
    useNavigation: () => ({ navigate: jest.fn(), pop: jest.fn() }),
  };
});
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: "token" })),
  setNotificationChannelAsync: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  removeNotificationSubscription: jest.fn(),
}));

jest.mock("expo-device", () => ({ isDevice: false }));

jest.mock("expo-constants", () => ({
  expoConfig: { extra: { eas: { projectId: "test" } } },
}));

jest.mock("react-native-purchases", () => ({
  setAttributes: jest.fn(async () => {}),
  setEmail: jest.fn(async () => {}),
  setDisplayName: jest.fn(async () => {}),
}));

jest.mock("../../util/http", () => ({
  storeExpoPushTokenInTrip: jest.fn(async () => {}),
}));

jest.mock("../../components/Premium/PremiumConstants", () => ({
  setAttributesAsync: jest.fn(async () => {}),
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import ProfileScreen from "../../screens/ProfileScreen";
import LayoutContextProvider from "../../store/layout-context";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { layoutFor } from "../../util/layout";

function renderProfileAt(
  width: number,
  height: number,
  tripHistory: string[] = ["t1"]
) {
  jest.spyOn(Dimensions, "get").mockReturnValue({
    width,
    height,
    scale: 3,
    fontScale: 1,
  });

  return renderWithAppProviders(
    <LayoutContextProvider>
      <ProfileScreen navigation={{ navigate: jest.fn() } as any} />
    </LayoutContextProvider>,
    {
      wrapNavigation: false,
      user: {
        userName: "Alice",
        tripHistory,
        updateTripHistory: jest.fn(async () => {}),
        loadUserNameFromStorage: jest.fn(),
      },
    }
  );
}

describe("Profile tablet layout", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("lays out profile action rows in a 50/50 grid on wide viewports", () => {
    const screen = renderProfileAt(1024, 768);

    expect(screen.getByTestId("profile-action-grid")).toBeTruthy();
    expect(
      within(screen.getByTestId("profile-action-grid")).getAllByTestId(
        "responsive-grid-column"
      )
    ).toHaveLength(2);
    expect(
      within(screen.getByTestId("my-budgets-hub-actions")).getAllByTestId(
        "responsive-grid-column"
      )
    ).toHaveLength(2);
    expect(screen.getByTestId("profile-feedback")).toBeTruthy();
    expect(screen.getByTestId("my-budgets-add-another")).toBeTruthy();
    expect(screen.getByTestId("my-budgets-join")).toBeTruthy();
  });

  it.each([
    ["an iPad upright", 1032, 1376],
    ["a phone on its side", 844, 390],
    ["a desktop window", 1512, 945],
  ])(
    "stands Feedback beside Summary on %s while the local price row is hidden, instead of leaving half of the row empty",
    (_name, width, height) => {
      const screen = renderProfileAt(width, height);
      const [left, right] = within(
        screen.getByTestId("profile-action-grid")
      ).getAllByTestId("responsive-grid-column");

      expect(within(left).getByTestId("my-budgets-summary")).toBeTruthy();
      expect(within(right).getByTestId("profile-feedback")).toBeTruthy();
      expect(screen.queryByTestId("profile-get-local-price")).toBeNull();
    }
  );

  it("keeps the title and the budgets in one centered page on an iPad on its side", () => {
    const screen = renderProfileAt(1180, 820);
    const page = screen.getByTestId("profile-page");

    expect(StyleSheet.flatten(page.props.style)).toMatchObject({
      maxWidth: 960,
      alignSelf: "center",
    });
    // the title stands above the budgets, at their left edge
    expect(within(page).getByTestId("profile-header")).toBeTruthy();
    expect(
      StyleSheet.flatten(
        screen.getByTestId("profile-scroll").props.contentContainerStyle
      ).maxWidth
    ).toBeUndefined();
  });

  it.each([
    ["a phone", 390, 844],
    ["an iPad", 820, 1180],
    ["an iPad on its side", 1180, 820],
  ])("lists the budgets one below the other on %s", (_name, width, height) => {
    const screen = renderProfileAt(width, height, ["t1", "t2", "t3"]);

    expect(screen.UNSAFE_getByType(FlatList).props.numColumns).toBe(1);
    expect(screen.queryByTestId("profile-budget-cell")).toBeNull();
  });

  it("shows the budgets two by two next to the sidebar", () => {
    const screen = renderProfileAt(1512, 945, ["t1", "t2", "t3", "t4"]);

    const list = screen.UNSAFE_getByType(FlatList);

    expect(list.props.numColumns).toBe(2);
    expect(screen.getAllByTestId("profile-budget-cell")).toHaveLength(4);
    // the columns stand under the two columns of the actions above them
    expect(list.props.columnWrapperStyle).toEqual({
      gap: layoutFor({ width: 1512, height: 945 }).space(3),
    });
  });

  it("lets the two budgets of a row end on one line, however much each one shows", () => {
    const screen = renderProfileAt(1512, 945, ["t1", "t2"]);

    for (const tripid of ["t1", "t2"]) {
      // the card takes the height of its row: the shorter one ends with the longer
      expect(screen.getByTestId(`trip-history-card-${tripid}`)).toHaveStyle({
        flex: 1,
      });
    }
  });

  it("keeps a budget at the height of what it shows where budgets stand one below the other", () => {
    const screen = renderProfileAt(390, 844, ["t1", "t2"]);

    expect(
      StyleSheet.flatten(screen.getByTestId("trip-history-card-t1").props.style)
        .flex
    ).toBeUndefined();
  });

  it("keeps the last of an odd number of budgets in its half of the row", () => {
    const screen = renderProfileAt(1512, 945, ["t1", "t2", "t3"]);
    const cells = screen.getAllByTestId("profile-budget-cell");

    expect(cells).toHaveLength(4);
    // three budgets and one empty half
    expect(cells.filter((cell) => cell.children.length > 0)).toHaveLength(3);
  });

  it("keeps profile actions in a single column on phones", () => {
    const screen = renderProfileAt(390, 844);

    expect(screen.queryByTestId("responsive-grid-column")).toBeNull();
    expect(screen.getByTestId("profile-feedback")).toBeTruthy();
  });
});
