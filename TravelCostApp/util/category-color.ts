import { DataColors, DataNeutral } from "../constants/theme";
import { getTripCategories, type Category } from "./category";

const [BLUE, ORANGE, AQUA, YELLOW, MAGENTA, GREEN, VIOLET, RED] = DataColors;

/** The colors of the categories every budget starts with. */
const DEFAULT_CATEGORY_COLORS: Record<string, string> = {
  food: ORANGE,
  "national-travel": AQUA,
  "international-travel": BLUE,
  accomodation: VIOLET,
  other: DataNeutral,
};

/** Own categories take these in turn: first the colors no default uses. */
const OWN_CATEGORY_COLORS = [
  YELLOW,
  MAGENTA,
  GREEN,
  RED,
  BLUE,
  ORANGE,
  AQUA,
  VIOLET,
];

let cachedKey = "";
let cachedColors = new Map<string, string>();

/**
 * The color of every category of a list. A default category keeps its own
 * color; an own category takes the next free one in the order of the list,
 * so adding a category at the end changes no other color. There are eight
 * colors: a category past them is gray, like "Other".
 */
export function categoryColors(list: Category[]): Map<string, string> {
  const key = list.map((category) => category.cat).join("\n");
  if (key === cachedKey) return cachedColors;

  const colors = new Map<string, string>();
  const taken = new Set<string>();
  for (const { cat } of list) {
    const fixed = DEFAULT_CATEGORY_COLORS[cat];
    if (!fixed) continue;
    colors.set(cat, fixed);
    taken.add(fixed);
  }
  for (const { cat } of list) {
    if (colors.has(cat)) continue;
    const free = OWN_CATEGORY_COLORS.find((color) => !taken.has(color));
    colors.set(cat, free ?? DataNeutral);
    if (free) taken.add(free);
  }

  cachedKey = key;
  cachedColors = colors;
  return colors;
}

/**
 * The color that marks a category in lists and charts. It follows the
 * category, never its rank: a category keeps its color after a rename and
 * whatever its share of the spending is.
 */
export function categoryColor(
  cat: string | null | undefined,
  list: Category[] = getTripCategories(),
): string {
  if (!cat || cat === "undefined") return DataNeutral;
  return (
    categoryColors(list).get(cat) ??
    DEFAULT_CATEGORY_COLORS[cat] ??
    DEFAULT_CATEGORY_COLORS[cat.toLowerCase()] ??
    DataNeutral
  );
}
