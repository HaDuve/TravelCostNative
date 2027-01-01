import * as React from "react";
import { Alert, FlatList, StyleSheet } from "react-native";
import {
  act,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const ReactActual = require("react");
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useFocusEffect: (cb: () => void | (() => void)) => {
      ReactActual.useEffect(() => {
        const cleanup = cb();
        return typeof cleanup === "function" ? cleanup : undefined;
      }, [cb]);
    },
  };
});

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light", Medium: "Medium" },
}));

jest.mock("react-native-sortables", () => {
  const ReactActual = require("react");
  const { View } = require("react-native");
  const Passthrough = ({ children }: { children?: React.ReactNode }) =>
    ReactActual.createElement(View, null, children);
  return {
    __esModule: true,
    default: {
      Grid: ({
        data,
        renderItem,
      }: {
        data: unknown[];
        renderItem: (info: { item: unknown; index: number }) => React.ReactNode;
      }) =>
        ReactActual.createElement(
          View,
          { testID: "category-sortable-grid" },
          data.map((item, index) =>
            ReactActual.createElement(
              View,
              { key: String(index) },
              renderItem({ item, index })
            )
          )
        ),
      Handle: Passthrough,
      Touchable: Passthrough,
    },
  };
});

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

const mockIsConnectionFastEnoughAsBool = jest.fn(async () => false);
jest.mock("../../util/connectionSpeed", () => ({
  isConnectionFastEnoughAsBool: (...args: unknown[]) =>
    mockIsConnectionFastEnoughAsBool(...args),
}));

const mockSetExpenseCat = jest.fn();
const mockGetExpenseCat = jest.fn(() => undefined);

jest.mock("../../store/mmkv", () => ({
  setExpenseCat: (...args: unknown[]) => mockSetExpenseCat(...args),
  getExpenseCat: (...args: unknown[]) => mockGetExpenseCat(...args),
  getMMKVObject: jest.fn(() => null),
  setMMKVObject: jest.fn(),
  MMKV_KEYS: { CATEGORY_LIST: "categoryList" },
}));

const cachedCategories = [
  {
    cat: "food",
    icon: "fast-food-outline",
    catString: "Food",
    color: "#434343",
  },
  {
    cat: "other",
    icon: "basket-outline",
    catString: "Other",
    color: "#434343",
  },
];

let mockGetCached = jest.fn(() => cachedCategories);
let mockReadCategoryList = jest.fn(async () => cachedCategories);

jest.mock("../../util/category-list", () => {
  const actual = jest.requireActual("../../util/category-list");
  return {
    ...actual,
    createCategoryListStore: () => ({
      getCached: (...args: unknown[]) => mockGetCached(...args),
      setCached: jest.fn(),
      fetchRemote: jest.fn(async () => null),
      saveRemote: jest.fn(async () => {}),
    }),
    readCategoryList: (...args: unknown[]) => mockReadCategoryList(...args),
  };
});

import CategoryPickScreen from "../../screens/CategoryPickScreen";
import {
  renderWithAppProviders,
  type AppProviderOverrides,
} from "../fixtures/app-providers";
import { en } from "../../i18n/supportedLanguages";
import { layoutFor } from "../../util/layout";
import {
  CATEGORY_LABEL_MAX_FONT_SCALE,
  CATEGORY_TILE_BORDER,
  CATEGORY_TILE_ICON,
} from "../../styles/category-pick-layout-tokens";
import {
  categoryPickTileMinHeight,
  fillLastCategoryRow,
} from "../../util/category-pick";

function renderScreen(
  routeParams: { expenseId?: string } = {},
  navigation = { navigate: jest.fn(), goBack: jest.fn() },
  overrides: AppProviderOverrides = {}
) {
  const screen = renderWithAppProviders(
    <CategoryPickScreen
      route={{ params: routeParams }}
      navigation={navigation}
    />,
    {
      wrapNavigation: false,
      network: { isConnected: true, strongConnection: true },
      user: {
        isPremium: true,
        checkPremium: jest.fn(async () => true),
        loadCatListFromAsyncInCtx: jest.fn(async () => {}),
      },
      ...overrides,
    }
  );
  return { screen, navigation };
}

describe("CategoryPickScreen", () => {
  let alertSpy: jest.SpyInstance;
  let useWindowDimensionsSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetExpenseCat.mockReturnValue(undefined);
    mockGetCached = jest.fn(() => cachedCategories);
    mockReadCategoryList = jest.fn(async () => cachedCategories);
    mockIsConnectionFastEnoughAsBool.mockResolvedValue(false);
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    useWindowDimensionsSpy = jest
      .spyOn(require("react-native"), "useWindowDimensions")
      .mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  });

  afterEach(() => {
    alertSpy.mockRestore();
    useWindowDimensionsSpy.mockRestore();
  });

  it("picks a category into ManageExpense for a new Fast expense", async () => {
    const { screen, navigation } = renderScreen();

    await waitFor(() => {
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });

    fireEvent.press(screen.getByLabelText("Food"));

    await waitFor(() => {
      expect(navigation.navigate).toHaveBeenCalledWith("ManageExpense", {
        pickedCat: "food",
        iconName: "fast-food-outline",
      });
    });
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  it("stores a temp category and goes back while editing an Expense", async () => {
    const { screen, navigation } = renderScreen({ expenseId: "exp-1" });

    await waitFor(() => {
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });

    fireEvent.press(screen.getByLabelText("Food"));

    await waitFor(() => {
      expect(mockSetExpenseCat).toHaveBeenCalledWith("exp-1", {
        expenseId: "exp-1",
        category: "food",
      });
      expect(navigation.goBack).toHaveBeenCalled();
    });
    expect(navigation.navigate).not.toHaveBeenCalledWith(
      "ManageExpense",
      expect.anything()
    );
  });

  it("skips category with the same payload as the old Continue path", async () => {
    const { screen, navigation } = renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("category-pick-skip")).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId("category-pick-skip"));

    expect(navigation.navigate).toHaveBeenCalledWith("ManageExpense", {
      pickedCat: "undefined",
    });
  });

  it("skips category while editing an Expense", async () => {
    const { screen, navigation } = renderScreen({ expenseId: "exp-1" });

    await waitFor(() => {
      expect(screen.getByTestId("category-pick-skip")).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId("category-pick-skip"));

    expect(mockSetExpenseCat).toHaveBeenCalledWith("exp-1", {
      expenseId: "exp-1",
      category: "undefined",
    });
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it("highlights the Expense current category as selected", async () => {
    mockGetExpenseCat.mockReturnValue({
      expenseId: "exp-1",
      category: "food",
    });

    const { screen } = renderScreen({ expenseId: "exp-1" });

    await waitFor(() => {
      const food = screen.getByLabelText("Food");
      expect(food.props.accessibilityState?.selected).toBe(true);
    });

    const other = screen.getByLabelText("Other");
    expect(other.props.accessibilityState?.selected).toBeFalsy();
  });

  it("opens Manage categories from Edit categories", async () => {
    const { screen, navigation } = renderScreen();

    await waitFor(() => {
      expect(screen.getByLabelText(en.editCategories)).toBeTruthy();
    });

    fireEvent.press(screen.getByLabelText(en.editCategories));

    await waitFor(() =>
      expect(navigation.navigate).toHaveBeenCalledWith("ManageCategory")
    );
  });

  const WITHOUT_PREMIUM = {
    user: {
      isPremium: false,
      checkPremium: jest.fn(async () => false),
      loadCatListFromAsyncInCtx: jest.fn(async () => {}),
    },
  };

  it("gives the first own category away and says so on the tile", async () => {
    const { screen, navigation } = renderScreen(
      { expenseId: "e1" },
      { navigate: jest.fn(), goBack: jest.fn() },
      WITHOUT_PREMIUM
    );
    expect(await screen.findByText("1 free")).toBeTruthy();

    fireEvent.press(screen.getByTestId("category-pick-tile-newCat"));
    await waitFor(() =>
      expect(navigation.navigate.mock.calls).toEqual([
        ["CategoryEditor", { pickAfterSave: true, expenseId: "e1" }],
      ])
    );
  });

  it("opens the Premium page right away for a new category without Premium, and goes on from there", async () => {
    const own = { cat: "Surf", icon: "water-outline", catString: "Surf" };
    mockGetCached.mockReturnValue([...cachedCategories, own]);
    mockReadCategoryList.mockResolvedValue([...cachedCategories, own]);
    const { screen, navigation } = renderScreen(
      { expenseId: "e1" },
      { navigate: jest.fn(), goBack: jest.fn() },
      {
        user: {
          isPremium: false,
          checkPremium: jest.fn(async () => false),
          loadCatListFromAsyncInCtx: jest.fn(async () => {}),
        },
      }
    );

    expect(screen.queryByText("1 free")).toBeNull();
    fireEvent.press(await screen.findByTestId("category-pick-tile-newCat"));

    await waitFor(() =>
      expect(navigation.navigate).toHaveBeenCalledWith("Paywall", {
        source: "custom_categories",
        next: {
          screen: "CategoryEditor",
          params: { pickAfterSave: true, expenseId: "e1" },
        },
      })
    );
    expect(navigation.navigate).toHaveBeenCalledTimes(1);
  });

  it("opens the editor from the New category tile and uses the result", async () => {
    const { screen, navigation } = renderScreen({ expenseId: "e1" });

    fireEvent.press(await screen.findByTestId("category-pick-tile-newCat"));

    await waitFor(() => {
      expect(navigation.navigate).toHaveBeenCalledWith("CategoryEditor", {
        pickAfterSave: true,
        expenseId: "e1",
      });
    });
  });

  it("keeps every tile the same width by filling the last row", async () => {
    const { screen } = renderScreen();
    await screen.findByLabelText("Food");

    // Food, Other and New category fill one row; a fourth tile starts a second.
    expect(screen.UNSAFE_getByType(FlatList).props.data).toHaveLength(3);
    expect(fillLastCategoryRow([...cachedCategories, ...cachedCategories], 3))
      .toHaveLength(6);
  });

  it("shows Edit categories as an icon control without visible title text", async () => {
    const { screen } = renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("category-pick-edit")).toBeTruthy();
    });

    expect(screen.getByLabelText(en.editCategories)).toBeTruthy();
    expect(screen.queryByText(en.editCategories)).toBeNull();
    expect(screen.getByTestId("icon-create-outline")).toBeTruthy();
  });

  it("alerts when Edit categories is pressed offline", async () => {
    const { screen, navigation } = renderScreen(
      {},
      { navigate: jest.fn(), goBack: jest.fn() },
      { network: { isConnected: false, strongConnection: false } }
    );

    await waitFor(() => {
      expect(screen.getByLabelText(en.editCategories)).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(screen.getByLabelText(en.editCategories));
    });

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        en.alertOffline,
        en.alertNeedOnlineCategory
      );
    });
    expect(navigation.navigate).not.toHaveBeenCalledWith("ManageCategory");
  });

  it("uses an adaptive column count on the category grid", async () => {
    const { screen } = renderScreen();

    await waitFor(() => {
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });

    const list = screen.UNSAFE_getByType(FlatList);
    expect(list.props.numColumns).toBe(3);
  });

  it("grows category tile minHeight with large Dynamic Type fontScale, as far as the labels grow", async () => {
    useWindowDimensionsSpy.mockReturnValue({
      width: 390,
      height: 844,
      scale: 2,
      fontScale: 2,
    });

    const { screen } = renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("category-pick-tile-food")).toBeTruthy();
    });

    const tile = screen.getByTestId("category-pick-tile-food");
    const styleProp = tile.props.style;
    const resolved =
      typeof styleProp === "function" ? styleProp({ pressed: false }) : styleProp;
    const style = StyleSheet.flatten(resolved) as { minHeight?: number };
    const layout = layoutFor({ width: 390, height: 844 });
    expect(style.minHeight).toBe(
      categoryPickTileMinHeight(layout, CATEGORY_LABEL_MAX_FONT_SCALE)
    );
    expect(style.minHeight).toBeGreaterThan(
      categoryPickTileMinHeight(layout, 1)
    );
    // every label stops growing at the same point, so they stay one size
    const label = within(tile).getByText("Food");
    expect(label.props.maxFontSizeMultiplier).toBe(
      CATEGORY_LABEL_MAX_FONT_SCALE
    );
  });

  it("keeps the icons of a row on one line and the tag above them, whatever the label needs", async () => {
    const { screen } = renderScreen(
      { expenseId: "e1" },
      { navigate: jest.fn(), goBack: jest.fn() },
      WITHOUT_PREMIUM
    );

    expect(await screen.findByText("1 free")).toBeTruthy();

    const contentOf = (testID: string) =>
      StyleSheet.flatten(
        within(screen.getByTestId(testID)).getByTestId(
          "category-tile-content"
        ).props.style
      ) as { justifyContent?: string; paddingTop?: number };
    const food = contentOf("category-pick-tile-food");
    const newTile = contentOf("category-pick-tile-newCat");

    // from the top: a second line of the label goes down, the icon stays
    expect(food.justifyContent).toBe("flex-start");
    expect(newTile.paddingTop).toBe(food.paddingTop);

    const tag = StyleSheet.flatten(
      screen.getByTestId("category-tile-tag").props.style
    ) as { top: number; paddingVertical: number };
    const tagText = within(
      screen.getByTestId("category-tile-tag")
    ).getByText(/.+/);
    const tagLine = (
      StyleSheet.flatten(tagText.props.style) as { lineHeight: number }
    ).lineHeight;
    // the glyph of the icon starts a good fifth into its square
    const glyphTop =
      CATEGORY_TILE_BORDER + (food.paddingTop as number) + CATEGORY_TILE_ICON * 0.2;
    expect(tag.top + tagLine + tag.paddingVertical * 2).toBeLessThan(glyphTop);
  });

  it("stands every tile in the same plain cell, so the tiles of a row are equally wide", async () => {
    const { screen } = renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("category-pick-tile-food")).toBeTruthy();
    });

    const tiles = screen.getAllByTestId(/^category-pick-tile-/);
    const cells = screen
      .getAllByTestId("category-pick-cell")
      .map((cell) => StyleSheet.flatten(cell.props.style));

    expect(tiles.map((tile) => tile.props.testID)).toContain(
      "category-pick-tile-newCat"
    );
    expect(cells).toHaveLength(tiles.length);
    cells.forEach((cell) => {
      expect(cell).toEqual(cells[0]);
      expect(cell.flex).toBe(1);
      expect(cell.borderWidth).toBeUndefined();
    });
  });

  it("does not show a full-screen spinner when picking a cached category", async () => {
    const { screen, navigation } = renderScreen();

    await waitFor(() => {
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });

    expect(screen.queryByTestId("category-pick-spinner")).toBeNull();

    fireEvent.press(screen.getByLabelText("Food"));

    expect(screen.queryByTestId("category-pick-spinner")).toBeNull();
    await waitFor(() => {
      expect(navigation.navigate).toHaveBeenCalledWith("ManageExpense", {
        pickedCat: "food",
        iconName: "fast-food-outline",
      });
    });
    expect(screen.queryByTestId("category-pick-spinner")).toBeNull();
  });

  it("shows a full-screen spinner only while loading with an empty cache", async () => {
    let resolveRead: (value: typeof cachedCategories) => void = () => {};
    mockGetCached = jest.fn(() => null);
    mockReadCategoryList = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveRead = resolve;
        })
    );

    const { screen } = renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("category-pick-spinner")).toBeTruthy();
    });
    expect(screen.queryByTestId("category-pick-list")).toBeNull();

    await act(async () => {
      resolveRead(cachedCategories);
    });

    await waitFor(() => {
      expect(screen.queryByTestId("category-pick-spinner")).toBeNull();
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });
  });

  it("shows a title and close control and no Cancel button", async () => {
    const { screen } = renderScreen();

    await waitFor(() => {
      expect(screen.getByText(en.pickCategoryTitle)).toBeTruthy();
      expect(screen.getByLabelText(en.close)).toBeTruthy();
    });

    expect(screen.queryByText(en.cancel)).toBeNull();
    expect(screen.queryByTestId("category-pick-back")).toBeNull();
    expect(screen.queryByTestId("category-pick-continue")).toBeNull();
  });

  it("enters reorder mode on long-press and shows Done", async () => {
    const { screen, navigation } = renderScreen();

    await waitFor(() => {
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });

    fireEvent(screen.getByLabelText("Food"), "onLongPress");

    await waitFor(() => {
      expect(screen.getByTestId("category-pick-reorder-done")).toBeTruthy();
      expect(screen.getByTestId("category-sortable-grid")).toBeTruthy();
    });
    expect(navigation.navigate).not.toHaveBeenCalledWith("Paywall", expect.anything());
    expect(screen.queryByTestId("category-pick-skip")).toBeNull();
  });

  it("does not enter reorder when offline and explains why", async () => {
    const { screen } = renderScreen(
      {},
      { navigate: jest.fn(), goBack: jest.fn() },
      { network: { isConnected: false, strongConnection: false } }
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });

    fireEvent(screen.getByLabelText("Food"), "onLongPress");

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        en.alertOffline,
        en.alertNeedOnlineCategory
      );
    });
    expect(screen.queryByTestId("category-pick-reorder-done")).toBeNull();
  });

  it("opens the paywall instead of reorder for non-premium travellers", async () => {
    const { screen, navigation } = renderScreen(
      {},
      { navigate: jest.fn(), goBack: jest.fn() },
      {
        user: {
          isPremium: false,
          checkPremium: jest.fn(async () => false),
          loadCatListFromAsyncInCtx: jest.fn(async () => {}),
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Food")).toBeTruthy();
    });

    fireEvent(screen.getByLabelText("Food"), "onLongPress");

    await waitFor(() => {
      expect(navigation.navigate).toHaveBeenCalledWith("Paywall", expect.anything());
    });
    expect(screen.queryByTestId("category-pick-reorder-done")).toBeNull();
  });
});
