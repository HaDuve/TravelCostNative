import * as React from "react";
import { Alert, StyleSheet } from "react-native";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const ReactActual = require("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useFocusEffect: (effect: () => void) => {
      ReactActual.useEffect(() => effect(), [effect]);
    },
  };
});
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn(), hide: jest.fn() },
}));
jest.mock("../../components/Premium/BlurPremium", () => () => {
  const { View } = require("react-native");
  return <View testID="blur-premium" />;
});
jest.mock("../../components/UI/ToastComponent", () => () => null);

const food = { cat: "food", icon: "fast-food-outline", catString: "Food" };
const scooter = {
  cat: "Scooter",
  icon: "bicycle-outline",
  catString: "Scooter",
};

let mockTripList: unknown[] | null | undefined;
let mockCachedList: unknown[] | null;
const mockSaveRemote = jest.fn(async (_tripid: string, _list: unknown) => {});
const mockFetchRemote = jest.fn(async () => mockTripList);

jest.mock("../../util/category-list", () => {
  const actual = jest.requireActual("../../util/category-list");
  return {
    ...actual,
    createCategoryListStore: () => ({
      getCached: () => mockCachedList,
      setCached: (list: unknown[]) => {
        mockCachedList = list;
      },
      fetchRemote: () => mockFetchRemote(),
      saveRemote: (tripid: string, list: unknown[]) =>
        mockSaveRemote(tripid, list),
    }),
  };
});

import Toast from "react-native-toast-message";
import ManageCategoryScreen from "../../screens/ManageCategoryScreen";
import { i18n } from "../../i18n/i18n";
import { defaultTripCategoryList } from "../../util/category-list";
import { renderWithAppProviders } from "../fixtures/app-providers";

const navigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setParams: jest.fn(),
};
const ONLINE = { isConnected: true, strongConnection: true };

function renderScreen(
  params: { deleteCat?: string; savedCat?: string } = {},
  network = ONLINE,
  isPremium = true
) {
  return renderWithAppProviders(
    <ManageCategoryScreen route={{ params }} navigation={navigation} />,
    {
      wrapNavigation: false,
      network,
      user: { isPremium, loadCatListFromAsyncInCtx: jest.fn(async () => {}) },
      trip: { tripid: "trip-1" },
    }
  );
}

describe("ManageCategoryScreen", () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockTripList = [food, scooter];
    mockCachedList = [food, scooter];
    mockSaveRemote.mockImplementation(async (_tripid, list) => {
      mockTripList = list as unknown[];
    });
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it("waits for the trip's categories instead of showing the defaults", async () => {
    mockCachedList = null;
    let answer: (list: unknown[]) => void = () => {};
    mockFetchRemote.mockImplementationOnce(
      () => new Promise((resolve) => (answer = resolve))
    );

    const screen = renderScreen();

    expect(screen.getByTestId("manage-category-loading")).toBeTruthy();
    expect(screen.queryByTestId("manage-category-list")).toBeNull();

    await act(async () => answer([scooter]));

    expect(screen.getByTestId("manage-category-row-Scooter")).toBeTruthy();
    expect(screen.queryByTestId("manage-category-row-food")).toBeNull();
  });

  it("opens the editor for a category and for a new one", async () => {
    const screen = renderScreen();
    const row = await screen.findByLabelText(
      i18n.t("editCategoryA11y", { name: "Scooter" })
    );
    expect(
      (StyleSheet.flatten(row.props.style) as { minHeight: number }).minHeight
    ).toBeGreaterThanOrEqual(48);

    fireEvent.press(row);
    expect(navigation.navigate).toHaveBeenLastCalledWith("CategoryEditor", {
      category: scooter,
    });

    fireEvent.press(screen.getByTestId("manage-category-new"));
    expect(navigation.navigate).toHaveBeenLastCalledWith("CategoryEditor", {
      category: undefined,
    });
  });

  it("deletes the category the editor asked for and brings it back with Undo", async () => {
    const screen = renderScreen({ deleteCat: "food" });

    await waitFor(() => expect(Toast.show).toHaveBeenCalled());
    expect(mockTripList).toEqual([scooter]);
    expect(screen.queryByTestId("manage-category-row-food")).toBeNull();

    const toast = (Toast.show as jest.Mock).mock.calls[0][0];
    expect(toast.text1).toBe(i18n.t("toastDeletedCategory", { name: "Food" }));

    await act(async () => toast.props.onUndo());
    expect(mockTripList).toEqual([food, scooter]);
    expect(screen.getByTestId("manage-category-row-food")).toBeTruthy();
  });

  it("puts the category back and offers no Undo when the delete is not saved", async () => {
    mockSaveRemote.mockRejectedValue(new Error("save failed"));

    const screen = renderScreen({ deleteCat: "food" });

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        i18n.t("error"),
        i18n.t("toastErrorSaveCategories")
      )
    );
    expect(screen.getByTestId("manage-category-row-food")).toBeTruthy();
    expect(Toast.show).not.toHaveBeenCalled();
  });

  it("keeps the category and says why when offline", async () => {
    const screen = renderScreen(
      { deleteCat: "food" },
      { isConnected: false, strongConnection: false }
    );

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        i18n.t("alertOffline"),
        i18n.t("alertNeedOnlineCategory")
      )
    );
    expect(screen.getByTestId("manage-category-row-food")).toBeTruthy();
    expect(mockSaveRemote).not.toHaveBeenCalled();
  });

  it("falls back to the defaults when the last category is deleted", async () => {
    mockTripList = [food];
    mockCachedList = [food];

    renderScreen({ deleteCat: "food" });

    await waitFor(() =>
      expect(mockSaveRemote).toHaveBeenCalledWith(
        "trip-1",
        defaultTripCategoryList()
      )
    );
  });

  it("restores the defaults only after asking, and only when something differs", async () => {
    const screen = renderScreen();

    fireEvent.press(await screen.findByTestId("manage-category-reset"));
    expect(mockSaveRemote).not.toHaveBeenCalled();
    const [, message, buttons] = alertSpy.mock.calls[0];
    expect(message).toBe(i18n.t("sureResetCategories"));

    await act(async () => buttons[1].onPress());
    expect(mockSaveRemote).toHaveBeenCalledWith(
      "trip-1",
      defaultTripCategoryList()
    );
    await waitFor(() =>
      expect(screen.queryByTestId("manage-category-reset")).toBeNull()
    );
  });

  it("lets someone without Premium look after their one free category", async () => {
    const screen = renderScreen({}, ONLINE, false);
    const press = async (testID: string) =>
      fireEvent.press(await screen.findByTestId(testID));
    expect(screen.queryByTestId("blur-premium")).toBeNull();
    expect(screen.queryByTestId("manage-category-reset")).toBeNull();

    await press("manage-category-row-Scooter");
    expect(navigation.navigate).toHaveBeenLastCalledWith("CategoryEditor", {
      category: scooter,
    });
    for (const locked of ["manage-category-row-food", "manage-category-new"]) {
      navigation.navigate.mockClear();
      await press(locked);
      expect(navigation.navigate.mock.calls).toEqual([
        ["Paywall", { source: "custom_categories" }],
      ]);
    }
  });

  it("stays open without Premium after deleting the free category, for Undo", async () => {
    const screen = renderScreen({ deleteCat: "Scooter" }, ONLINE, false);
    await waitFor(() => expect(Toast.show).toHaveBeenCalled());

    expect(screen.queryByTestId("manage-category-row-Scooter")).toBeNull();
    expect(screen.queryByTestId("blur-premium")).toBeNull();
    fireEvent.press(screen.getByTestId("manage-category-new"));
    expect(navigation.navigate).toHaveBeenLastCalledWith("CategoryEditor", {
      category: undefined,
    });
  });

  it("is locked without Premium when there are more own categories", async () => {
    const vet = { cat: "Vet", icon: "paw-outline", catString: "Vet" };
    mockTripList = [food, scooter, vet];
    mockCachedList = mockTripList;
    const screen = renderScreen({}, ONLINE, false);
    expect(await screen.findByTestId("blur-premium")).toBeTruthy();
  });
});
