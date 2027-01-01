import { Radius, scaled } from "../constants/theme";
import { ROW_SEPARATOR_INSET } from "../components/UI/RowCard";
import type { LayoutProfile } from "../util/layout";

export type ExpenseListRowLayoutVariant = "ledger" | "templatePicker";

/**
 * Heights and side margins of the Expense list. Rows and headers have fixed
 * heights: the list computes its scroll offsets from them.
 */
export function expenseListMetrics(layout: LayoutProfile) {
  // by device, not by window width: a phone on its side keeps phone rows
  const rowHeight = scaled(64);
  return {
    rowHeight,
    /** Row height used for scroll offsets; the same as the drawn height. */
    rowOffset: rowHeight,
    headerHeight: scaled(40),
    headerPaddingBottom: 8,
    /** Space between the screen edge and the cards of the list. */
    paddingLeft: layout.space(3),
    paddingRight: layout.space(3),
    /** Corner radius of a group of rows. */
    groupRadius: Radius.lg,
    /** Height of the bar with the actions for selected Expenses. */
    selectionBarHeight: scaled(52),
  };
}

/** Sizes inside one Expense row. */
export function expenseListRowLayoutTokens(
  layout: LayoutProfile,
  variant: ExpenseListRowLayoutVariant,
) {
  const metrics = expenseListMetrics(layout);
  const isTemplatePicker = variant === "templatePicker";

  return {
    rowShell: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 12,
      paddingHorizontal: 14,
      // a template shows its whole Description on up to two lines
      minHeight: isTemplatePicker ? scaled(68) : metrics.rowHeight,
      height: isTemplatePicker ? undefined : metrics.rowHeight,
      paddingVertical: isTemplatePicker ? 10 : 0,
    },
    /** Edge of the category chip, before the iPad and Mac scale. */
    chipSize: 40,
    /** Where the line between two rows starts: under the text, not the chip. */
    separatorInset: ROW_SEPARATOR_INSET,
    descriptionLines: isTemplatePicker ? 2 : 1,
    amountColumn: {
      flexShrink: 0,
      maxWidth: "42%" as const,
      alignItems: "flex-end" as const,
    },
  };
}

export type ExpenseListRowLayoutTokens = ReturnType<
  typeof expenseListRowLayoutTokens
>;
