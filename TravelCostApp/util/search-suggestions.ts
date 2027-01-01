const MAX_TRAVELLERS = 3;
const MAX_CATEGORIES = 3;
const MAX_DESCRIPTIONS = 2;

type SearchedExpense = {
  category?: string | null;
  description?: string | null;
};

type RestingSuggestionsInput = {
  travellerNames: string[];
  /** The Expenses of the Trip that suggestions are drawn from. */
  expenses: SearchedExpense[];
  /** What a category is called on the screen, by its key. */
  categoryLabels: Map<string, string>;
};

/** The values that occur most, the most frequent first. */
function mostUsed(
  values: (string | null | undefined)[],
  atLeast: number,
  limit: number,
): string[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value?.trim();
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= atLeast)
    .sort(([, a], [, b]) => b - a)
    .slice(0, limit)
    .map(([value]) => value);
}

/**
 * What an empty search field offers: searches that are worth one tap in
 * this Trip. The Travellers when there are several, the categories most
 * was spent in, and Descriptions that come up again and again.
 */
export function restingSearchSuggestions({
  travellerNames,
  expenses,
  categoryLabels,
}: RestingSuggestionsInput): string[] {
  // Alone in a Trip, the own name finds everything.
  const travellers =
    travellerNames.length > 1 ? travellerNames.slice(0, MAX_TRAVELLERS) : [];
  const categories = mostUsed(
    expenses.map((expense) => categoryLabels.get(expense.category ?? "")),
    1,
    MAX_CATEGORIES,
  );
  const descriptions = mostUsed(
    expenses.map((expense) => expense.description),
    2,
    MAX_DESCRIPTIONS,
  );

  const seen = new Set<string>();
  return [...travellers, ...categories, ...descriptions].filter((text) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
