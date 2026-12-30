import * as React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));
jest.mock("../../components/Premium/BlurPremium", () => () => {
  const { View } = require("react-native");
  return <View testID="blur-premium" />;
});

const mockSetExpenseCat = jest.fn();
jest.mock("../../store/mmkv", () => ({
  setExpenseCat: (...args: unknown[]) => mockSetExpenseCat(...args),
  getMMKVObject: jest.fn(() => null),
  setMMKVObject: jest.fn(),
  MMKV_KEYS: { CATEGORY_LIST: "categoryList" },
}));

const food = { cat: "food", icon: "fast-food-outline", catString: "Food" };
const scooter = {
  cat: "Scooter",
  icon: "bicycle-outline",
  catString: "Scooter",
};
let mockCachedList: unknown[] | null = null;
const mockSaveRemote = jest.fn(async (_tripid: string, _list: unknown) => {});

jest.mock("../../util/category-list", () => {
  const actual = jest.requireActual("../../util/category-list");
  return {
    ...actual,
    createCategoryListStore: () => ({
      getCached: () => mockCachedList,
      setCached: jest.fn(),
      fetchRemote: async () => [food, scooter],
      saveRemote: (tripid: string, list: unknown[]) =>
        mockSaveRemote(tripid, list),
    }),
  };
});

import CategoryEditorScreen from "../../screens/CategoryEditorScreen";
import { i18n } from "../../i18n/i18n";
import { formatCategoryIconLabel } from "../../util/category-icons";
import { renderWithAppProviders } from "../fixtures/app-providers";

const navigation = {
  goBack: jest.fn(),
  pop: jest.fn(),
  popTo: jest.fn(),
  replace: jest.fn(),
};
const coffee = { cat: "Coffee", catString: "Coffee", icon: "cafe-outline" };

type Params = React.ComponentProps<
  typeof CategoryEditorScreen
>["route"]["params"];

function renderScreen(params: Params = {}, isOnline = true, isPremium = true) {
  return renderWithAppProviders(
    <CategoryEditorScreen route={{ params }} navigation={navigation} />,
    {
      wrapNavigation: false,
      network: { isConnected: isOnline, strongConnection: isOnline },
      user: { isPremium, loadCatListFromAsyncInCtx: jest.fn(async () => {}) },
      trip: { tripid: "trip-1" },
    }
  );
}

type Screen = ReturnType<typeof renderScreen>;

async function save(screen: Screen) {
  await act(async () => {
    fireEvent.press(screen.getByTestId("category-editor-save"));
  });
}

function fillInCoffee(screen: Screen) {
  fireEvent.changeText(screen.getByTestId("category-editor-name"), "Coffee");
  fireEvent.press(screen.getByLabelText(formatCategoryIconLabel(coffee.icon)));
}

describe("CategoryEditorScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCachedList = [food, scooter];
    mockSaveRemote.mockImplementation(async () => {});
  });

  it("uses a new category for the Expense it was made for", async () => {
    const screen = renderScreen({ pickAfterSave: true });
    fillInCoffee(screen);
    await save(screen);

    expect(mockSaveRemote).toHaveBeenCalledWith("trip-1", [
      food,
      scooter,
      coffee,
    ]);
    expect(navigation.replace).toHaveBeenCalledWith("ManageExpense", {
      pickedCat: "Coffee",
      iconName: "cafe-outline",
    });
  });

  it("returns to the open Expense form with the new category", async () => {
    const screen = renderScreen({ pickAfterSave: true, expenseId: "e1" });
    fillInCoffee(screen);
    await save(screen);

    expect(mockSetExpenseCat).toHaveBeenCalledWith("e1", {
      expenseId: "e1",
      category: "Coffee",
    });
    expect(navigation.pop).toHaveBeenCalledWith(2);
  });

  it("returns to the list when it was opened from there", async () => {
    const screen = renderScreen();
    fillInCoffee(screen);
    await save(screen);

    expect(navigation.popTo).toHaveBeenCalledWith("ManageCategory", {
      savedCat: "Coffee",
    });
  });

  it("changes name and icon of a category and keeps its key", async () => {
    const screen = renderScreen({ category: scooter });
    const name = screen.getByTestId("category-editor-name");
    expect(name.props.value).toBe("Scooter");

    fireEvent.changeText(name, "Motorbike");
    fireEvent.press(screen.getByLabelText("Speedometer"));
    await save(screen);

    expect(mockSaveRemote).toHaveBeenCalledWith("trip-1", [
      food,
      { cat: "Scooter", catString: "Motorbike", icon: "speedometer-outline" },
    ]);
  });

  it("hands a delete to the list, which can undo it", () => {
    const screen = renderScreen({ category: scooter });
    fireEvent.press(screen.getByTestId("category-editor-delete"));

    expect(navigation.popTo).toHaveBeenCalledWith("ManageCategory", {
      deleteCat: "Scooter",
    });
  });

  it("asks for a name and saves nothing without one", async () => {
    const screen = renderScreen();
    await save(screen);

    expect(screen.getByText(i18n.t("categoryAddMissingName"))).toBeTruthy();
    expect(mockSaveRemote).not.toHaveBeenCalled();
  });

  it("rejects a name that is already on the list", async () => {
    const screen = renderScreen();
    fireEvent.changeText(screen.getByTestId("category-editor-name"), "scooter");
    await save(screen);

    expect(screen.getByText(i18n.t("categoryNameDuplicate"))).toBeTruthy();
    expect(mockSaveRemote).not.toHaveBeenCalled();
  });

  it("stays open with the input when saving fails, and a second try works", async () => {
    mockSaveRemote.mockRejectedValueOnce(new Error("save failed"));
    const screen = renderScreen();
    fillInCoffee(screen);
    await save(screen);

    expect(screen.getByText(i18n.t("toastErrorSaveCategories"))).toBeTruthy();
    expect(screen.getByTestId("category-editor-name").props.value).toBe(
      "Coffee"
    );
    expect(navigation.popTo).not.toHaveBeenCalled();

    await save(screen);
    expect(navigation.popTo).toHaveBeenCalled();
  });

  it("stays open with the input when offline", async () => {
    const screen = renderScreen({}, false);
    fillInCoffee(screen);
    await save(screen);

    expect(screen.getByText(i18n.t("alertNeedOnlineCategory"))).toBeTruthy();
    expect(screen.getByTestId("category-editor-name").props.value).toBe(
      "Coffee"
    );
    expect(navigation.popTo).not.toHaveBeenCalled();
  });

  it("saves once when the button is pressed twice", async () => {
    let finish: () => void = () => {};
    mockSaveRemote.mockImplementation(
      () => new Promise((resolve) => (finish = resolve))
    );
    const screen = renderScreen();
    fillInCoffee(screen);
    await save(screen);
    expect(screen.getByTestId("category-editor-saving")).toBeTruthy();
    await save(screen);
    await act(async () => finish());

    await waitFor(() => expect(navigation.popTo).toHaveBeenCalledTimes(1));
    expect(mockSaveRemote).toHaveBeenCalledTimes(1);
  });

  it("opens the keyboard for a new category, but not under the paywall", () => {
    const autoFocus = (screen: Screen) =>
      screen.getByTestId("category-editor-name").props.autoFocus;

    expect(autoFocus(renderScreen())).toBe(true);
    expect(autoFocus(renderScreen({}, true, false))).toBe(false);
    expect(autoFocus(renderScreen({ category: scooter }))).toBe(false);
  });

  it("is open without Premium for the first own category, and for changing it", () => {
    const isLocked = (params: Params) => {
      const screen = renderScreen(params, true, false);
      const isBlurred = screen.queryByTestId("blur-premium") !== null;
      screen.unmount();
      return isBlurred;
    };
    expect(isLocked({ category: scooter })).toBe(false);
    expect(isLocked({ category: food })).toBe(true);
    expect(isLocked({})).toBe(true);

    mockCachedList = [food];
    expect(isLocked({})).toBe(false);

    // Made with Premium that has ended: they stay, and stay as they are.
    mockCachedList = [food, scooter, coffee];
    expect(isLocked({ category: scooter })).toBe(true);
  });
});
