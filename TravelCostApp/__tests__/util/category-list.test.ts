import type { Category } from "../../util/category";
import {
  writeCategoryList,
  readCategoryList,
  changeCategoryList,
  commitCategoryEdit,
  commitNewCategory,
  isDefaultCategoryList,
  removeCategoryAt,
  insertCategoryAt,
  appendNewCategoryTile,
  defaultTripCategoryList,
  moveCategoryAt,
  persistReorderedCategoryList,
  type CategoryListStore,
} from "../../util/category-list";

function makeCategory(
  overrides: Partial<Category> & Pick<Category, "cat" | "icon">
): Category {
  return {
    catString: overrides.catString ?? overrides.cat,
    ...overrides,
  };
}

function makeStore(
  overrides: Partial<CategoryListStore> & {
    cache?: Category[] | null;
  } = {}
): CategoryListStore & { cache: Category[] | null; remoteWrites: Category[][] } {
  const remoteWrites: Category[][] = [];
  const store = {
    cache: overrides.cache ?? null,
    remoteWrites,
    getCached: jest.fn(() => store.cache),
    setCached: jest.fn((list: Category[]) => {
      store.cache = list;
    }),
    fetchRemote: jest.fn(async () => null),
    saveRemote: jest.fn(async (_tripid: string, list: Category[]) => {
      remoteWrites.push(list);
    }),
    ...overrides,
  };
  return store;
}

describe("writeCategoryList", () => {
  it("writes the new category list to local cache and the trip on the server", async () => {
    const previous = [
      makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
    ];
    const next = [
      ...previous,
      makeCategory({
        cat: "Coffee",
        icon: "cafe-outline",
        catString: "Coffee",
      }),
    ];
    const store = makeStore({ cache: previous });

    const result = await writeCategoryList(store, "trip-1", next, {
      isOnline: true,
    });

    expect(result.status).toBe("saved");
    expect(store.cache).toEqual(next);
    expect(store.remoteWrites).toEqual([next]);
    expect(store.setCached).toHaveBeenCalledWith(next);
    expect(store.saveRemote).toHaveBeenCalledWith("trip-1", next);
  });

  it("never persists the + New Category tile on the trip category list", async () => {
    const real = [
      makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
    ];
    const withNewTile = [
      ...real,
      makeCategory({
        cat: "newCat",
        icon: "add-outline",
        catString: "+ New Category",
      }),
    ];
    const store = makeStore({ cache: real });

    const result = await writeCategoryList(store, "trip-1", withNewTile, {
      isOnline: true,
    });

    expect(result.status).toBe("saved");
    expect(store.cache).toEqual(real);
    expect(store.remoteWrites).toEqual([real]);
  });

  it("reports offline without writing the trip when not online", async () => {
    const previous = [
      makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
    ];
    const next = [
      ...previous,
      makeCategory({
        cat: "Coffee",
        icon: "cafe-outline",
        catString: "Coffee",
      }),
    ];
    const store = makeStore({ cache: previous });

    const result = await writeCategoryList(store, "trip-1", next, {
      isOnline: false,
    });

    expect(result).toEqual({ status: "offline", list: next });
    expect(store.saveRemote).not.toHaveBeenCalled();
    expect(store.cache).toEqual(previous);
  });

  it("keeps cache unchanged and returns error when the trip update fails", async () => {
    const previous = [
      makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
    ];
    const next = [
      makeCategory({ cat: "Meals", icon: "fast-food-outline", catString: "Meals" }),
    ];
    const store = makeStore({
      cache: previous,
      saveRemote: jest.fn(async () => {
        throw new Error("network down");
      }),
    });

    const result = await writeCategoryList(store, "trip-1", next, {
      isOnline: true,
    });

    expect(result.status).toBe("error");
    expect(store.cache).toEqual(previous);
    expect(store.setCached).not.toHaveBeenCalled();
  });
});

describe("readCategoryList", () => {
  it("returns the cached trip category list before contacting the server", async () => {
    const cached = [
      makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
    ];
    const store = makeStore({
      cache: cached,
      fetchRemote: jest.fn(async () => {
        throw new Error("should not fetch when offline");
      }),
    });

    const list = await readCategoryList(store, "trip-1", { isOnline: false });

    expect(list).toEqual(cached);
    expect(store.fetchRemote).not.toHaveBeenCalled();
  });

  it("refreshes from the trip when online and updates the local cache", async () => {
    const cached = [
      makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
    ];
    const remote = [
      makeCategory({ cat: "Meals", icon: "fast-food-outline", catString: "Meals" }),
      makeCategory({
        cat: "newCat",
        icon: "add-outline",
        catString: "+ New Category",
      }),
    ];
    const store = makeStore({
      cache: cached,
      fetchRemote: jest.fn(async () => remote),
    });

    const list = await readCategoryList(store, "trip-1", { isOnline: true });

    expect(list).toEqual([
      makeCategory({ cat: "Meals", icon: "fast-food-outline", catString: "Meals" }),
    ]);
    expect(store.cache).toEqual([
      makeCategory({ cat: "Meals", icon: "fast-food-outline", catString: "Meals" }),
    ]);
    expect(store.fetchRemote).toHaveBeenCalledWith("trip-1");
  });

  it("shows the defaults, not the last opened trip's list, for a trip without a list", async () => {
    const store = makeStore({
      cache: [makeCategory({ cat: "Scooter", icon: "bicycle-outline" })],
      fetchRemote: jest.fn(async () => null),
    });

    const list = await readCategoryList(store, "trip-2", { isOnline: true });

    expect(list).toEqual(defaultTripCategoryList());
    expect(store.cache).toEqual(defaultTripCategoryList());
  });

  it("keeps the cached list when the trip could not be loaded", async () => {
    const cached = [makeCategory({ cat: "Scooter", icon: "bicycle-outline" })];
    const store = makeStore({
      cache: cached,
      fetchRemote: jest.fn(async () => undefined),
    });

    const list = await readCategoryList(store, "trip-1", { isOnline: true });

    expect(list).toEqual(cached);
    expect(store.cache).toEqual(cached);
  });
});

describe("commitCategoryEdit", () => {
  const list = [
    makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
    makeCategory({ cat: "other", icon: "basket-outline", catString: "Other" }),
  ];

  it("changes name and icon while keeping the category key for Expenses", () => {
    const result = commitCategoryEdit(list, list[0], {
      name: "Meals",
      icon: "pizza-outline",
    });

    expect(result).toEqual({
      status: "committed",
      list: [
        makeCategory({
          cat: "food",
          icon: "pizza-outline",
          catString: "Meals",
        }),
        makeCategory({
          cat: "other",
          icon: "basket-outline",
          catString: "Other",
        }),
      ],
    });
    expect(list[0].catString).toBe("Food");
  });

  it("rejects an empty name and keeps the previous category name", () => {
    const result = commitCategoryEdit(list, list[0], {
      name: "   ",
      icon: "pizza-outline",
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "empty",
      list,
    });
  });

  it("rejects a duplicate name and keeps the previous category name", () => {
    const result = commitCategoryEdit(list, list[0], {
      name: "other ",
      icon: "pizza-outline",
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "duplicate",
      list,
    });
  });
});

describe("defaultTripCategoryList / appendNewCategoryTile", () => {
  it("defaults omit the + New Category tile; pick UI can append it without persisting", () => {
    const defaults = defaultTripCategoryList();
    expect(defaults.every((category) => category.cat !== "newCat")).toBe(true);

    const tile = makeCategory({
      cat: "newCat",
      icon: "add-outline",
      catString: "New Category",
    });
    const withTile = appendNewCategoryTile(defaults, tile);
    expect(withTile[withTile.length - 1]).toEqual(tile);
    expect(defaults).not.toContainEqual(tile);
  });
});

describe("removeCategoryAt / insertCategoryAt", () => {
  it("removes a category and restores it in the original position on undo", () => {
    const list = [
      makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
      makeCategory({
        cat: "Coffee",
        icon: "cafe-outline",
        catString: "Coffee",
      }),
      makeCategory({ cat: "other", icon: "basket-outline", catString: "Other" }),
    ];

    const removed = removeCategoryAt(list, 1);
    expect(removed.list).toEqual([list[0], list[2]]);
    expect(removed.removed).toEqual(list[1]);
    expect(removed.index).toBe(1);

    const restored = insertCategoryAt(removed.list, removed.removed, removed.index);
    expect(restored).toEqual(list);
  });
});

describe("commitNewCategory", () => {
  const list = [
    makeCategory({ cat: "food", icon: "fast-food-outline", catString: "Food" }),
  ];

  it("appends a new category at the end of the trip category list", () => {
    const result = commitNewCategory(list, "Coffee", "cafe-outline");

    expect(result).toEqual({
      status: "committed",
      category: makeCategory({
        cat: "Coffee",
        icon: "cafe-outline",
        catString: "Coffee",
      }),
      list: [
        list[0],
        makeCategory({
          cat: "Coffee",
          icon: "cafe-outline",
          catString: "Coffee",
        }),
      ],
    });
    expect(list).toHaveLength(1);
  });

  it("rejects a duplicate name with the same rule as rename", () => {
    expect(commitNewCategory(list, "Food", "cafe-outline")).toEqual({
      status: "rejected",
      reason: "duplicate",
      list,
    });
  });

  it("rejects a name that only differs in capitals from one on the list", () => {
    expect(commitNewCategory(list, " food ", "cafe-outline")).toMatchObject({
      status: "rejected",
      reason: "duplicate",
    });
  });

  it("rejects an empty name", () => {
    expect(commitNewCategory(list, "  ", "cafe-outline")).toMatchObject({
      status: "rejected",
      reason: "empty",
    });
  });

  it("does not take over the key of a renamed category", () => {
    const renamed = [
      makeCategory({
        cat: "Scooter",
        icon: "bicycle-outline",
        catString: "Motorbike",
      }),
    ];

    expect(commitNewCategory(renamed, "Scooter", "walk-outline")).toMatchObject({
      status: "committed",
      category: { cat: "Scooter 2", catString: "Scooter" },
    });
  });

  it("does not use a key that means something else in the app", () => {
    expect(commitNewCategory(list, "undefined", "eye-outline")).toMatchObject({
      status: "committed",
      category: { cat: "undefined 2", catString: "undefined" },
    });
  });
});

describe("moveCategoryAt", () => {
  const food = makeCategory({
    cat: "food",
    icon: "fast-food-outline",
    catString: "Food",
  });
  const coffee = makeCategory({
    cat: "Coffee",
    icon: "cafe-outline",
    catString: "Coffee",
  });
  const other = makeCategory({
    cat: "other",
    icon: "basket-outline",
    catString: "Other",
  });

  it("moves a category earlier in the trip category list", () => {
    const list = [food, coffee, other];

    expect(moveCategoryAt(list, 2, 0)).toEqual([other, food, coffee]);
    expect(list).toEqual([food, coffee, other]);
  });

  it("moves a category later in the trip category list", () => {
    const list = [food, coffee, other];

    expect(moveCategoryAt(list, 0, 2)).toEqual([coffee, other, food]);
  });

  it("keeps the + New Category tile fixed at the end when reordering", () => {
    const newTile = makeCategory({
      cat: "newCat",
      icon: "add-outline",
      catString: "+ New Category",
    });
    const list = [food, coffee, other, newTile];

    expect(moveCategoryAt(list, 0, 2)).toEqual([
      coffee,
      other,
      food,
      newTile,
    ]);
  });
});

describe("persistReorderedCategoryList", () => {
  const food = makeCategory({
    cat: "food",
    icon: "fast-food-outline",
    catString: "Food",
  });
  const coffee = makeCategory({
    cat: "Coffee",
    icon: "cafe-outline",
    catString: "Coffee",
  });
  const other = makeCategory({
    cat: "other",
    icon: "basket-outline",
    catString: "Other",
  });

  it("persists the reordered trip category list to cache and the trip", async () => {
    const previous = [food, coffee, other];
    const next = [other, food, coffee];
    const store = makeStore({
      cache: previous,
      fetchRemote: jest.fn(async () => previous),
    });

    const result = await persistReorderedCategoryList(
      store,
      "trip-1",
      previous,
      next,
      { isOnline: true }
    );

    expect(result).toEqual({ status: "saved", list: next });
    expect(store.cache).toEqual(next);
    expect(store.remoteWrites).toEqual([next]);
  });

  it("keeps another Traveller's changes made while the tiles were moved", async () => {
    const diving = makeCategory({ cat: "Diving", icon: "water-outline" });
    const renamedFood = { ...food, catString: "Groceries" };
    const store = makeStore({
      // Coffee was deleted, Diving added and Food renamed meanwhile.
      fetchRemote: jest.fn(async () => [renamedFood, other, diving]),
    });

    const result = await persistReorderedCategoryList(
      store,
      "trip-1",
      [food, coffee, other],
      [other, coffee, food],
      { isOnline: true }
    );

    expect(result).toEqual({
      status: "saved",
      list: [other, renamedFood, diving],
    });
    expect(store.remoteWrites).toEqual([[other, renamedFood, diving]]);
  });

  it("saves nothing when the trip's list could not be loaded", async () => {
    const previous = [food, coffee, other];
    const store = makeStore({ fetchRemote: jest.fn(async () => undefined) });

    const result = await persistReorderedCategoryList(
      store,
      "trip-1",
      previous,
      [other, food, coffee],
      { isOnline: true }
    );

    expect(result).toMatchObject({ status: "error", list: previous });
    expect(store.saveRemote).not.toHaveBeenCalled();
  });

  it("reverts to the previous order when the trip update fails", async () => {
    const previous = [food, coffee, other];
    const next = [other, food, coffee];
    const store = makeStore({
      cache: previous,
      fetchRemote: jest.fn(async () => previous),
      saveRemote: jest.fn(async () => {
        throw new Error("network down");
      }),
    });

    const result = await persistReorderedCategoryList(
      store,
      "trip-1",
      previous,
      next,
      { isOnline: true }
    );

    expect(result).toEqual({
      status: "error",
      list: previous,
      error: expect.any(Error),
    });
    expect(store.cache).toEqual(previous);
  });

  it("reverts to the previous order when offline", async () => {
    const previous = [food, coffee, other];
    const next = [other, food, coffee];
    const store = makeStore({ cache: previous });

    const result = await persistReorderedCategoryList(
      store,
      "trip-1",
      previous,
      next,
      { isOnline: false }
    );

    expect(result).toEqual({ status: "offline", list: previous });
    expect(store.saveRemote).not.toHaveBeenCalled();
    expect(store.cache).toEqual(previous);
  });
});

describe("isDefaultCategoryList", () => {
  it("is true for the defaults and false once a name, icon or order changed", () => {
    const defaults = defaultTripCategoryList();

    expect(isDefaultCategoryList(defaults)).toBe(true);
    expect(isDefaultCategoryList([...defaults].reverse())).toBe(false);
    expect(
      isDefaultCategoryList([
        { ...defaults[0], catString: "Groceries" },
        ...defaults.slice(1),
      ])
    ).toBe(false);
    expect(
      isDefaultCategoryList([
        { ...defaults[0], icon: "pizza-outline" },
        ...defaults.slice(1),
      ])
    ).toBe(false);
  });
});

describe("changeCategoryList", () => {
  const coffee = makeCategory({
    cat: "Coffee",
    icon: "cafe-outline",
    catString: "Coffee",
  });
  const diving = makeCategory({
    cat: "Diving",
    icon: "water-outline",
    catString: "Diving",
  });
  const withoutOther = (list: Category[]) =>
    list.filter(({ cat }) => cat !== "other");

  const makeTripStore = (overrides: Partial<CategoryListStore> = {}) =>
    makeStore({ fetchRemote: async () => [coffee, diving], ...overrides });

  it("changes the list the trip has now, not the defaults or an old copy", async () => {
    const store = makeTripStore({ getCached: () => [coffee] });

    const result = await changeCategoryList(store, "trip-1", withoutOther, {
      isOnline: true,
    });

    expect(result.status).toBe("saved");
    expect(store.saveRemote).toHaveBeenCalledWith("trip-1", [coffee, diving]);
  });

  it("starts from the defaults, not the last opened trip's list, when the trip has no list yet", async () => {
    const store = makeTripStore({
      getCached: () => [coffee, diving],
      fetchRemote: async () => null,
    });

    await changeCategoryList(store, "trip-1", withoutOther, { isOnline: true });

    expect(store.saveRemote).toHaveBeenCalledWith(
      "trip-1",
      withoutOther(defaultTripCategoryList())
    );
  });

  it("saves nothing when the trip's list could not be loaded", async () => {
    const store = makeTripStore({ fetchRemote: async () => undefined });

    const result = await changeCategoryList(store, "trip-1", withoutOther, {
      isOnline: true,
    });

    expect(result.status).toBe("error");
    expect(store.saveRemote).not.toHaveBeenCalled();
  });

  it("saves nothing offline or when the change is called off", async () => {
    const store = makeTripStore();

    const offline = await changeCategoryList(store, "trip-1", withoutOther, {
      isOnline: false,
    });
    const calledOff = await changeCategoryList(store, "trip-1", () => null, {
      isOnline: true,
    });

    expect(offline.status).toBe("offline");
    expect(calledOff).toEqual({ status: "unchanged", list: [coffee, diving] });
    expect(store.saveRemote).not.toHaveBeenCalled();
  });

  it("returns the list the trip still has when saving fails", async () => {
    const store = makeTripStore({
      saveRemote: async () => {
        throw new Error("save failed");
      },
    });

    const result = await changeCategoryList(store, "trip-1", () => [], {
      isOnline: true,
    });

    expect(result).toMatchObject({ status: "error", list: [coffee, diving] });
  });
});
