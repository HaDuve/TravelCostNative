jest.mock("../../store/mmkv", () => ({
  getMMKVObject: jest.fn(() => null),
  setMMKVObject: jest.fn(),
  MMKV_KEYS: { CATEGORY_LIST: "categoryList" },
}));

import { DataColors, DataNeutral } from "../../constants/theme";
import { getMMKVObject } from "../../store/mmkv";
import type { Category } from "../../util/category";
import { categoryColor, categoryColors } from "../../util/category-color";

const [BLUE, ORANGE, AQUA, YELLOW, MAGENTA, GREEN, VIOLET, RED] = DataColors;

const category = (cat: string): Category => ({
  cat,
  catString: cat,
  icon: "pricetag-outline",
});

const DEFAULTS = [
  "food",
  "international-travel",
  "accomodation",
  "national-travel",
  "other",
].map(category);

describe("categoryColors", () => {
  it("gives the categories every budget starts with their own colors", () => {
    const colors = categoryColors(DEFAULTS);

    expect(Object.fromEntries(colors)).toEqual({
      food: ORANGE,
      "international-travel": BLUE,
      accomodation: VIOLET,
      "national-travel": AQUA,
      other: DataNeutral,
    });
  });

  it("gives own categories the colors that no default category has, in the order of the list", () => {
    const colors = categoryColors([
      ...DEFAULTS,
      category("diving"),
      category("visa"),
      category("coworking"),
      category("gifts"),
    ]);

    expect(colors.get("diving")).toBe(YELLOW);
    expect(colors.get("visa")).toBe(MAGENTA);
    expect(colors.get("coworking")).toBe(GREEN);
    expect(colors.get("gifts")).toBe(RED);
  });

  it("changes no color when a category is added at the end", () => {
    const before = categoryColors([...DEFAULTS, category("diving")]);
    const after = categoryColors([
      ...DEFAULTS,
      category("diving"),
      category("visa"),
    ]);

    for (const [cat, color] of before) {
      expect(after.get(cat)).toBe(color);
    }
  });

  it("keeps the colors when the list is in another order", () => {
    const colors = categoryColors([
      category("diving"),
      category("other"),
      category("food"),
    ]);

    expect(colors.get("food")).toBe(ORANGE);
    expect(colors.get("other")).toBe(DataNeutral);
    expect(colors.get("diving")).toBe(YELLOW);
  });

  it("uses a color of a default category that the budget no longer has", () => {
    const own = ["a", "b", "c", "d", "e", "f", "g", "h"].map(category);

    const colors = categoryColors(own);

    expect(own.map(({ cat }) => colors.get(cat))).toEqual([
      YELLOW,
      MAGENTA,
      GREEN,
      RED,
      BLUE,
      ORANGE,
      AQUA,
      VIOLET,
    ]);
  });

  it("never gives two categories the same color while there are colors left", () => {
    const colors = categoryColors([
      ...DEFAULTS,
      category("diving"),
      category("visa"),
      category("coworking"),
      category("gifts"),
    ]);
    const hues = [...colors.values()].filter((color) => color !== DataNeutral);

    expect(new Set(hues).size).toBe(hues.length);
    expect(hues).toHaveLength(8);
  });

  it("is gray past the eighth color, never a new hue", () => {
    const colors = categoryColors([
      ...DEFAULTS,
      ...["a", "b", "c", "d", "e", "f"].map(category),
    ]);

    expect(colors.get("d")).toBe(RED);
    expect(colors.get("e")).toBe(DataNeutral);
    expect(colors.get("f")).toBe(DataNeutral);
  });

  it("answers the same list from memory", () => {
    const list = [...DEFAULTS, category("museums")];

    expect(categoryColors(list)).toBe(categoryColors([...list]));
  });
});

describe("categoryColor", () => {
  it("is the color of the category in the list", () => {
    const list = [...DEFAULTS, category("diving")];

    expect(categoryColor("food", list)).toBe(ORANGE);
    expect(categoryColor("diving", list)).toBe(YELLOW);
  });

  it("is gray for an Expense without a category", () => {
    expect(categoryColor(null, DEFAULTS)).toBe(DataNeutral);
    expect(categoryColor(undefined, DEFAULTS)).toBe(DataNeutral);
    expect(categoryColor("", DEFAULTS)).toBe(DataNeutral);
    expect(categoryColor("undefined", DEFAULTS)).toBe(DataNeutral);
  });

  it("is gray for a category that the budget does not have", () => {
    expect(categoryColor("deleted-category", DEFAULTS)).toBe(DataNeutral);
  });

  it("knows a default category that the list of the budget lost, also by its old spelling", () => {
    const list = [category("diving")];

    expect(categoryColor("food", list)).toBe(ORANGE);
    expect(categoryColor("Food", list)).toBe(ORANGE);
  });

  it("reads the categories of the Active trip when no list is given", () => {
    jest
      .mocked(getMMKVObject)
      .mockReturnValue([...DEFAULTS, category("surfing")]);

    expect(categoryColor("surfing")).toBe(YELLOW);

    jest.mocked(getMMKVObject).mockReturnValue(null);
  });
});
