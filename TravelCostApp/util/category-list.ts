import type { Category } from "./category";
import { DEFAULTCATEGORIES, getCategoryLabel } from "./category";
import { fetchCategories, updateTrip } from "./http";
import { MAX_OWN_CATEGORIES_NONPREMIUM } from "../confAppConstants";
import { getMMKVObject, MMKV_KEYS, setMMKVObject } from "../store/mmkv";

export const NEW_CATEGORY_CAT = "newCat";
export const UNDO_DELETE_CATEGORY_WINDOW_MS = 8000;

export type CategoryListStore = {
  getCached: () => Category[] | null | undefined;
  setCached: (list: Category[]) => void;
  /** null: the trip has no list of its own. undefined: it could not be loaded. */
  fetchRemote: (tripid: string) => Promise<Category[] | null | undefined>;
  saveRemote: (tripid: string, list: Category[]) => Promise<void>;
};

export type WriteCategoryListResult =
  | { status: "saved"; list: Category[] }
  | { status: "offline"; list: Category[] }
  | { status: "error"; list: Category[]; error: unknown };

export type ChangeCategoryListResult =
  | WriteCategoryListResult
  | { status: "unchanged"; list: Category[] };

export function withoutNewCategoryTile(list: Category[]): Category[] {
  return list.filter((category) => category.cat !== NEW_CATEGORY_CAT);
}

/** Trip category list defaults — excludes the pick-screen-only "+ New Category" tile. */
export function defaultTripCategoryList(): Category[] {
  return withoutNewCategoryTile(DEFAULTCATEGORIES);
}

export function appendNewCategoryTile(
  list: Category[],
  tile: Category
): Category[] {
  return [...withoutNewCategoryTile(list), tile];
}

export function createCategoryListStore(
  overrides: Partial<CategoryListStore> = {}
): CategoryListStore {
  return {
    getCached: () => getMMKVObject(MMKV_KEYS.CATEGORY_LIST) as Category[] | null,
    setCached: (list) => setMMKVObject(MMKV_KEYS.CATEGORY_LIST, list),
    fetchRemote: (tripid) => fetchCategories(tripid),
    saveRemote: async (tripid, list) => {
      await updateTrip(tripid, {
        categories: JSON.stringify(list),
      });
    },
    ...overrides,
  };
}

export type CommitCategoryEditResult =
  | { status: "committed"; list: Category[] }
  | { status: "rejected"; reason: "empty" | "duplicate"; list: Category[] };

export type CategoryNameValidation =
  | { status: "ok"; trimmed: string }
  | { status: "rejected"; reason: "empty" | "duplicate" };

function isSameName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

/** Shared empty/duplicate rule for edit and add, on the names a User sees. */
export function validateCategoryName(
  list: Category[],
  name: string,
  options: { excludeIndex?: number } = {}
): CategoryNameValidation {
  const trimmed = name.trim();
  if (!trimmed) {
    return { status: "rejected", reason: "empty" };
  }

  const duplicate = list.some(
    (category, i) =>
      i !== options.excludeIndex &&
      isSameName(getCategoryLabel(category), trimmed)
  );
  if (duplicate) {
    return { status: "rejected", reason: "duplicate" };
  }

  return { status: "ok", trimmed };
}

export type CommitNewCategoryResult =
  | { status: "committed"; list: Category[]; category: Category }
  | { status: "rejected"; reason: "empty" | "duplicate"; list: Category[] };

/** Keys with a meaning of their own in the app. */
const RESERVED_KEYS = [NEW_CATEGORY_CAT, "undefined"];

/**
 * The key is the name, unless a renamed category still holds that key for its
 * Expenses ("Scooter", now called "Motorbike").
 */
function uniqueCategoryKey(list: Category[], name: string): string {
  const isTaken = (key: string) =>
    RESERVED_KEYS.includes(key) || list.some(({ cat }) => cat === key);
  let key = name;
  for (let n = 2; isTaken(key); n++) {
    key = `${name} ${n}`;
  }
  return key;
}

export function commitNewCategory(
  list: Category[],
  name: string,
  iconName: string
): CommitNewCategoryResult {
  const validation = validateCategoryName(list, name);
  if (validation.status === "rejected") {
    return { status: "rejected", reason: validation.reason, list };
  }

  const category: Category = {
    cat: uniqueCategoryKey(list, validation.trimmed),
    catString: validation.trimmed,
    icon: iconName,
  };
  return {
    status: "committed",
    list: [...list, category],
    category,
  };
}

/** Changes name and icon. A category someone else just deleted is added back. */
export function commitCategoryEdit(
  list: Category[],
  category: Category,
  changes: { name: string; icon: string }
): CommitCategoryEditResult {
  const index = list.findIndex(({ cat }) => cat === category.cat);
  const validation = validateCategoryName(list, changes.name, {
    excludeIndex: index,
  });
  if (validation.status === "rejected") {
    return { status: "rejected", reason: validation.reason, list };
  }

  const current = index < 0 ? category : list[index];
  const isRenamed = getCategoryLabel(current) !== validation.trimmed;
  // Keep `cat` stable so existing Expenses still resolve this category.
  const edited: Category = {
    ...current,
    icon: changes.icon,
    ...(isRenamed ? { catString: validation.trimmed } : {}),
  };
  return {
    status: "committed",
    list:
      index < 0
        ? [...list, edited]
        : list.map((item, i) => (i === index ? edited : item)),
  };
}

/** The categories someone added; renamed default ones do not count. */
export function ownCategories(list: Category[]): Category[] {
  const defaults = new Set(defaultTripCategoryList().map(({ cat }) => cat));
  return list.filter(
    ({ cat }) => cat !== NEW_CATEGORY_CAT && !defaults.has(cat)
  );
}

/** Whether a new category is still free in this Trip, without Premium. */
export function isNewCategoryFree(list: Category[]): boolean {
  return ownCategories(list).length < MAX_OWN_CATEGORIES_NONPREMIUM;
}

/** Without Premium, the free own category can still be renamed and deleted. */
export function isCategoryFreeToEdit(list: Category[], cat: string): boolean {
  const own = ownCategories(list);
  return (
    own.length <= MAX_OWN_CATEGORIES_NONPREMIUM &&
    own.some((category) => category.cat === cat)
  );
}

/** True when there is nothing for "Restore default categories" to restore. */
export function isDefaultCategoryList(list: Category[]): boolean {
  const defaults = defaultTripCategoryList();
  return (
    list.length === defaults.length &&
    list.every(
      (category, i) =>
        category.cat === defaults[i].cat &&
        category.icon === defaults[i].icon &&
        getCategoryLabel(category) === getCategoryLabel(defaults[i])
    )
  );
}

export function removeCategoryAt(
  list: Category[],
  index: number
): { list: Category[]; removed: Category; index: number } {
  const removed = list[index];
  return {
    list: [...list.slice(0, index), ...list.slice(index + 1)],
    removed,
    index,
  };
}

export function insertCategoryAt(
  list: Category[],
  category: Category,
  index: number
): Category[] {
  const clamped = Math.max(0, Math.min(index, list.length));
  return [...list.slice(0, clamped), category, ...list.slice(clamped)];
}

/** Move a category within the trip list; "+ New Category" tile stays last. */
export function moveCategoryAt(
  list: Category[],
  fromIndex: number,
  toIndex: number
): Category[] {
  const newTile = list.find((category) => category.cat === NEW_CATEGORY_CAT);
  const movable = withoutNewCategoryTile(list);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= movable.length ||
    toIndex >= movable.length ||
    fromIndex === toIndex
  ) {
    return list;
  }

  const next = [...movable];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return newTile ? [...next, newTile] : next;
}

/** `list` in the order of `ordered`; categories that are not in it go last. */
function sortLike(list: Category[], ordered: Category[]): Category[] {
  const position = ({ cat }: Category) => {
    const index = ordered.findIndex((category) => category.cat === cat);
    return index < 0 ? ordered.length : index;
  };
  return [...list].sort((a, b) => position(a) - position(b));
}

/**
 * Saves only the new order: the categories themselves come from the trip, see
 * changeCategoryList. On offline/error, returns the previous order so the UI
 * can revert.
 */
export async function persistReorderedCategoryList(
  store: CategoryListStore,
  tripid: string,
  previousList: Category[],
  nextList: Category[],
  options: { isOnline: boolean }
): Promise<WriteCategoryListResult> {
  const previousClean = withoutNewCategoryTile(previousList);
  const result = await changeCategoryList(
    store,
    tripid,
    (current) => sortLike(current, nextList),
    options
  );

  if (result.status === "error") {
    return { status: "error", list: previousClean, error: result.error };
  }

  if (result.status === "offline") {
    return { status: "offline", list: previousClean };
  }

  return { status: "saved", list: result.list };
}

/**
 * A trip without a list of its own has the defaults. The cache is no substitute:
 * it can still hold the list of the trip that was open before.
 */
function tripCategoryList(remote: Category[] | null): Category[] {
  const list = withoutNewCategoryTile(remote ?? []);
  return list.length > 0 ? list : defaultTripCategoryList();
}

export async function readCategoryList(
  store: CategoryListStore,
  tripid: string,
  options: { isOnline: boolean }
): Promise<Category[]> {
  const cached = store.getCached();
  const cachedList = cached ? withoutNewCategoryTile(cached) : null;

  if (!options.isOnline) {
    return cachedList ?? defaultTripCategoryList();
  }

  try {
    const remote = await store.fetchRemote(tripid);
    if (remote !== undefined) {
      const next = tripCategoryList(remote);
      store.setCached(next);
      return next;
    }
  } catch {
    // Fall back to cache / defaults when the trip cannot be reached.
  }

  return cachedList ?? defaultTripCategoryList();
}

export async function writeCategoryList(
  store: CategoryListStore,
  tripid: string,
  list: Category[],
  options: { isOnline: boolean }
): Promise<WriteCategoryListResult> {
  const cleanList = withoutNewCategoryTile(list);

  if (!options.isOnline) {
    return { status: "offline", list: cleanList };
  }

  try {
    await store.saveRemote(tripid, cleanList);
    store.setCached(cleanList);
    return { status: "saved", list: cleanList };
  } catch (error) {
    return { status: "error", list: cleanList, error };
  }
}

/**
 * Applies one change to the list the trip has right now, never to the copy on
 * screen: that copy can be the defaults while the trip is still loading, or
 * older than another Traveller's edit, and saving it would erase their
 * categories. `change` returns null when there is nothing to save.
 */
export async function changeCategoryList(
  store: CategoryListStore,
  tripid: string,
  change: (current: Category[]) => Category[] | null,
  options: { isOnline: boolean }
): Promise<ChangeCategoryListResult> {
  const cached = withoutNewCategoryTile(store.getCached() ?? []);
  const known = cached.length > 0 ? cached : defaultTripCategoryList();
  if (!options.isOnline) {
    return { status: "offline", list: known };
  }

  let remote: Category[] | null | undefined;
  try {
    remote = await store.fetchRemote(tripid);
  } catch (error) {
    return { status: "error", list: known, error };
  }
  if (remote === undefined) {
    return {
      status: "error",
      list: known,
      error: new Error("Could not load the trip category list"),
    };
  }

  const current = tripCategoryList(remote);
  const next = change(current);
  if (next === null) {
    return { status: "unchanged", list: current };
  }
  const result = await writeCategoryList(store, tripid, next, options);
  return result.status === "saved" ? result : { ...result, list: current };
}
