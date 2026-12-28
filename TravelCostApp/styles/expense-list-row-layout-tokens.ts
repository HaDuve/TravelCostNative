import type { LayoutProfile } from "../util/layout";
import { constantScale, dynamicScale } from "../util/scalingUtil";

export type ExpenseListRowLayoutVariant = "ledger" | "templatePicker";

/**
 * Heights and side padding of the Expense list. The phone sizes grow with the
 * screen width, which left a 151pt row for two lines of text on a 13" iPad.
 */
export function expenseListMetrics(layout: LayoutProfile) {
  if (layout.breakpoint === "narrow") {
    return {
      rowHeight: constantScale(55),
      /** Row height used for scroll offsets, and the height of the toolbar. */
      rowOffset: dynamicScale(55, true),
      headerHeight: dynamicScale(32, true),
      headerPaddingBottom: dynamicScale(4, true),
      toolbarMarginTop: dynamicScale(12, true),
      toolbarPaddingRight: dynamicScale(20),
      paddingLeft: dynamicScale(16),
      paddingRight: dynamicScale(16),
    };
  }

  const rowHeight = Math.max(56, Math.round(constantScale(48, 0.5)));
  return {
    rowHeight,
    rowOffset: rowHeight,
    headerHeight: Math.max(32, Math.round(constantScale(28, 0.5))),
    headerPaddingBottom: 4,
    toolbarMarginTop: 0,
    toolbarPaddingRight: layout.space(1),
    paddingLeft: layout.space(3),
    paddingRight: layout.space(3),
  };
}

function templatePickerRowShell(layout: LayoutProfile) {
  return {
    alignItems: "flex-start" as const,
    paddingVertical:
      layout.breakpoint === "narrow"
        ? dynamicScale(10, true)
        : layout.space(2),
    width: "100%" as const,
    minHeight: constantScale(72, 0.5),
    height: undefined as number | undefined,
    justifyContent: "flex-start" as const,
  };
}

function groupedLedgerRowShell(layout: LayoutProfile) {
  return {
    justifyContent: "flex-start" as const,
    alignItems: "center" as const,
    minHeight: expenseListMetrics(layout).rowHeight,
    height: undefined as number | undefined,
    paddingVertical: 0,
    paddingLeft: expenseListMetrics(layout).paddingLeft,
    paddingRight: expenseListMetrics(layout).paddingRight,
    gap: layout.space(2),
  };
}

function narrowLedgerRowShell() {
  return {
    justifyContent: "space-between" as const,
    minHeight: constantScale(55, 0.5),
    height: constantScale(55, 0.5),
  };
}

/**
 * The unmoderated phone sizes grow with the full screen width on a tablet: they
 * cut the Description short and push the flag above the row's middle.
 */
function groupedFlagSlot() {
  return {
    width: constantScale(50, 0.5),
    height: undefined as number | undefined,
  };
}

function groupedTravellerSlot() {
  return {
    width: constantScale(55, 0.5),
    height: undefined as number | undefined,
    alignItems: "center" as const,
  };
}

/** Phone offsets that would push an icon or a flag below the middle of a tablet row. */
const GROUPED_CENTERED_SLOT = {
  height: undefined as number | undefined,
  marginTop: 0,
};

function groupedAmountColumn() {
  return {
    flexShrink: 0,
    width: constantScale(104, 0.5),
    minHeight: constantScale(40, 0.5),
    height: constantScale(40, 0.5),
    marginLeft: "auto" as const,
    paddingHorizontal: 0,
    alignItems: "flex-end" as const,
  };
}

/** Just wide enough for the amount, so the Description gets the rest of a phone row. */
function narrowAmountColumn() {
  return {
    flexShrink: 0,
    width: constantScale(104, 0.5),
    minHeight: constantScale(40, 0.5),
    height: constantScale(40, 0.5),
    marginLeft: undefined as "auto" | undefined,
  };
}

export function expenseListRowLayoutTokens(
  layout: LayoutProfile,
  variant: ExpenseListRowLayoutVariant
) {
  if (variant === "templatePicker") {
    return {
      rowShell: templatePickerRowShell(layout),
      amountColumn: {
        flexShrink: 0,
        width: constantScale(108, 0.5),
        minHeight: constantScale(40, 0.5),
        height: undefined as number | undefined,
        marginLeft: undefined as "auto" | undefined,
      },
      flagSlot: undefined,
      travellerSlot: undefined,
      centeredSlot: undefined,
    };
  }

  if (layout.breakpoint !== "narrow") {
    return {
      rowShell: groupedLedgerRowShell(layout),
      amountColumn: groupedAmountColumn(),
      flagSlot: groupedFlagSlot(),
      travellerSlot: groupedTravellerSlot(),
      centeredSlot: GROUPED_CENTERED_SLOT,
    };
  }

  return {
    rowShell: narrowLedgerRowShell(),
    amountColumn: narrowAmountColumn(),
    flagSlot: undefined,
    travellerSlot: undefined,
    centeredSlot: undefined,
  };
}

export type ExpenseListRowLayoutTokens = ReturnType<
  typeof expenseListRowLayoutTokens
>;
