import { i18n } from "../i18n/i18n";
import { GlobalStyles } from "../constants/styles";
import { asyncStoreGetObject } from "../store/async-storage";
import { CATEGORY_KEYWORDS } from "./categoryKeywords";
import { ExpenseData } from "./expense";
import { getMMKVObject, MMKV_KEYS } from "../store/mmkv";

// interface of category objects with id, name, iconName and color
export interface Category {
  // name is deprecated, use catString instead
  name?: string;
  id?: number;
  cat: string;
  catString?: string;
  icon: string;
  color?: string;
  keywords?: string[];
}

export const UNKNOWN_CATEGORY_ICON = "help-outline";

export function getCatSymbol(cat: string) {
  switch (cat) {
    case "food":
    case "Food":
    case i18n.t("catFoodString"):
      return "fast-food-outline";
    case "national-travel":
    case i18n.t("catNatTravString"):
      return "car-outline";
    case "international-travel":
    case i18n.t("catIntTravString"):
      return "airplane-outline";

    case "accomodation":
    case i18n.t("catAccoString"):
    case "Accomodation": // label shipped with this typo; may be stored on old expenses
      return "bed-outline";
    case "other":
    case i18n.t("catOtherString"):
      return "basket-outline";
    case "traveller":
      return "happy-outline";
    default:
      return UNKNOWN_CATEGORY_ICON;
  }
}

function storedCategories(): Category[] {
  const list = getMMKVObject(MMKV_KEYS.CATEGORY_LIST);
  return Array.isArray(list) ? list : [];
}

/** The active trip's categories, or the defaults before it has its own. */
export function getTripCategories(): Category[] {
  const stored = storedCategories();
  const list = stored.length > 0 ? stored : DEFAULTCATEGORIES;
  return list.filter((category) => category.cat !== "newCat");
}

/**
 * The category an Expense points to. Expenses store the key (`cat`), which
 * survives a rename; older ones may hold the name instead.
 */
export function findCategory(
  cat: string,
  list: Category[] | null | undefined = storedCategories()
): Category | undefined {
  if (!cat || !list) return undefined;
  return (
    list.find((category) => category.cat === cat) ??
    list.find((category) => category.catString === cat)
  );
}

export function getCatSymbolMMKV(cat: string) {
  const list = storedCategories();
  const category =
    findCategory(cat, list) ?? list.find((category) => category.icon === cat);
  return category?.icon ?? getCatSymbol(cat);
}

const DEFAULT_LABEL_KEYS: Record<string, string> = {
  food: "catFoodString",
  "international-travel": "catIntTravString",
  "national-travel": "catNatTravString",
  accomodation: "catAccoString",
  other: "catOtherString",
};

/** Names the defaults shipped with earlier; saved trip lists still hold them. */
const RETIRED_DEFAULT_LABELS: Record<string, string[]> = {
  "international-travel": ["International Travel", "Internationale Reisen"],
  "national-travel": ["National Travel", "Nationale Reisen"],
  accomodation: ["Accomodation"],
};

function isDefaultLabel(cat: string, label: string): boolean {
  const key = DEFAULT_LABEL_KEYS[cat];
  if (!key) return false;
  return (
    Object.values(i18n.translations).some(
      (translation) => translation?.[key] === label
    ) || (RETIRED_DEFAULT_LABELS[cat] ?? []).includes(label)
  );
}

/**
 * What the User calls a category: the name they gave it, or the default name in
 * the app language. A saved list holds default names in the language it was
 * saved in, so an unchanged default is translated again here.
 */
export function getCategoryLabel(category: Category): string {
  const ownName = category.catString ?? category.name;
  if (ownName && !isDefaultLabel(category.cat, ownName)) return ownName;
  return getDefaultCatLabel(category.cat);
}

/** Name of an Expense's category, including renames on this trip. */
export function getCatLocalized(cat: string) {
  const category = storedCategories().find((stored) => stored.cat === cat);
  return category ? getCategoryLabel(category) : getDefaultCatLabel(cat);
}

function getDefaultCatLabel(cat: string) {
  switch (cat) {
    case "food":
      return i18n.t("catFoodString");
    case "Food":
      return i18n.t("catFoodString");
    case "national-travel":
      return i18n.t("catNatTravString");
    case "international-travel":
      return i18n.t("catIntTravString");
    case "accomodation":
      return i18n.t("catAccoString");
    case "other":
      return i18n.t("catOtherString");
    case "undefined":
      return i18n.t("noCategory");
    default: {
      return cat;
    }
  }
}

function getMaxCategoryMap(categoryCountMap: CategoryCountMap) {
  // return the category with the most matches
  let maxCategory = "";
  let maxCount = -1;
  Object.keys(categoryCountMap).forEach((category) => {
    if (categoryCountMap[category] > maxCount) {
      maxCount = categoryCountMap[category];
      maxCategory = category;
    }
  });
  if (maxCategory) return maxCategory;
}

type CategoryCountMap = {
  [key: string]: number;
};

export function mapDescriptionToCategory(
  description: string,
  categories: Category[],
  expenses: ExpenseData[]
) {
  if (!description) return "";
  if (!categories) return "";
  if (description?.length < 3) return "";
  const descriptionWords = description.trim().toLowerCase().split(" ");

  // check if the description contains a keyword of a category
  const categoryCountMap: CategoryCountMap = {};
  categories.forEach((category) => {
    const keywords = category.keywords ?? [];
    keywords.push(category.cat);
    keywords.forEach((keyword) => {
      const keywordsSplit = keyword.trim().toLowerCase().split(" ");
      keywordsSplit.forEach((word) => {
        if (descriptionWords.includes(word)) {
          categoryCountMap[category.cat] =
            (categoryCountMap[category.cat] || 0) + 1;
        }
      });
    });
  });

  // check if the description matches the description of an expense
  expenses?.forEach((expense) => {
    const splitDescription = expense.description
      .trim()
      .toLowerCase()
      .split(" ");
    splitDescription.forEach((word) => {
      if (descriptionWords.includes(word)) {
        categoryCountMap[expense.category] =
          (categoryCountMap[expense.category] || 0) + 1;
      }
    });
  });
  const maxCategory = getMaxCategoryMap(categoryCountMap);

  return maxCategory;
}

export const DEFAULTCATEGORIES: Category[] = [
  {
    id: 1,
    icon: "fast-food-outline",
    color: GlobalStyles.colors.textColor,
    cat: "food",
    catString: i18n.t("catFoodString"),
    keywords: CATEGORY_KEYWORDS.find(
      (CATEGORY_KEYWORD) => CATEGORY_KEYWORD.cat === "food"
    ).keywords,
  },
  {
    id: 2,
    icon: "airplane-outline",
    color: GlobalStyles.colors.textColor,
    cat: "international-travel",
    catString: i18n.t("catIntTravString"),
    keywords: CATEGORY_KEYWORDS.find(
      (CATEGORY_KEYWORD) => CATEGORY_KEYWORD.cat === "international-travel"
    ).keywords,
  },
  {
    id: 3,
    icon: "bed-outline",
    color: GlobalStyles.colors.textColor,
    cat: "accomodation",
    catString: i18n.t("catAccoString"),
    keywords: CATEGORY_KEYWORDS.find(
      (CATEGORY_KEYWORD) => CATEGORY_KEYWORD.cat === "accomodation"
    ).keywords,
  },
  {
    id: 4,
    icon: "car-outline",
    color: GlobalStyles.colors.textColor,
    cat: "national-travel",
    catString: i18n.t("catNatTravString"),
    keywords: CATEGORY_KEYWORDS.find(
      (CATEGORY_KEYWORD) => CATEGORY_KEYWORD.cat === "national-travel"
    ).keywords,
  },
  {
    id: 5,
    icon: "basket-outline",
    color: GlobalStyles.colors.textColor,
    cat: "other",
    catString: i18n.t("catOtherString"),
    keywords: CATEGORY_KEYWORDS.find(
      (CATEGORY_KEYWORD) => CATEGORY_KEYWORD.cat === "other"
    ).keywords,
  },
  {
    id: 6,
    icon: "add-outline",
    color: GlobalStyles.colors.textColor,
    cat: "newCat",
    catString: i18n.t("catNewString"),
  },
];
