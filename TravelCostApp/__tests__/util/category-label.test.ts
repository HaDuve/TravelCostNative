let mockStoredList: unknown = null;

jest.mock("../../store/mmkv", () => ({
  getMMKVObject: jest.fn(() => mockStoredList),
  setMMKVObject: jest.fn(),
  MMKV_KEYS: { CATEGORY_LIST: "categoryList" },
}));

import {
  findCategory,
  getCategoryLabel,
  getCatLocalized,
  getCatSymbolMMKV,
  getTripCategories,
} from "../../util/category";
import { i18n } from "../../i18n/i18n";
import { de, en } from "../../i18n/supportedLanguages";

const motorbike = {
  cat: "Scooter",
  catString: "Motorbike",
  icon: "bicycle-outline",
};

describe("category names and icons of Expenses", () => {
  beforeEach(() => {
    mockStoredList = null;
    i18n.locale = "en";
  });

  it("shows the new name and keeps the icon after a category is renamed", () => {
    mockStoredList = [motorbike];

    expect(getCatLocalized("Scooter")).toBe("Motorbike");
    expect(getCatSymbolMMKV("Scooter")).toBe("bicycle-outline");
  });

  it("shows the new name of a renamed default category", () => {
    mockStoredList = [
      { cat: "food", catString: "Groceries", icon: "cart-outline" },
    ];

    expect(getCatLocalized("food")).toBe("Groceries");
    expect(getCatSymbolMMKV("food")).toBe("cart-outline");
  });

  it("translates unchanged defaults, whatever language or version saved them", () => {
    i18n.locale = "de";

    for (const saved of [en.catNatTravString, "National Travel"]) {
      expect(
        getCategoryLabel({
          cat: "national-travel",
          catString: saved,
          icon: "car-outline",
        })
      ).toBe(de.catNatTravString);
    }
    expect(
      getCategoryLabel({ cat: "food", catString: "Food", icon: "x" })
    ).toBe(de.catFoodString);
  });

  it("still finds Expenses that stored the name instead of the key", () => {
    expect(findCategory("Motorbike", [motorbike])).toBe(motorbike);
    expect(findCategory("Gone", [motorbike])).toBeUndefined();
    expect(findCategory("Gone", null)).toBeUndefined();
  });

  it("prefers the key when another category now has that name", () => {
    const scooter = { cat: "Scooter 2", catString: "Scooter", icon: "walk" };

    expect(findCategory("Scooter", [scooter, motorbike])).toBe(motorbike);
  });

  it("names a skipped category in plain words", () => {
    expect(getCatLocalized("undefined")).toBe(en.noCategory);
  });

  it("lists the trip's categories, or the defaults, without the add tile", () => {
    expect(getTripCategories().map(({ cat }) => cat)).not.toContain("newCat");
    expect(getTripCategories().length).toBeGreaterThan(0);

    mockStoredList = [motorbike];
    expect(getTripCategories()).toEqual([motorbike]);
  });
});
