import { daysBetween } from "./date";
import { DuplicateOption } from "./expense";

/** Inclusive day count for a date span (matches ExpenseForm `daysBeween`). */
export function countInclusiveDaysInRange(
  startDate: Date,
  endDate: Date
): number {
  if (!startDate || !endDate) return 1;
  return daysBetween(endDate, startDate) + 1;
}

/** Per-day amount × days — **Ranged duplicate** total. */
export function multiplyAmountForRangedDuplicate(
  amount: number,
  inclusiveDayCount: number
): number {
  return amount * inclusiveDayCount;
}

/** Total amount ÷ days — **Ranged split** per-day share. */
export function divideAmountForRangedSplit(
  amount: number,
  inclusiveDayCount: number
): number {
  return amount / inclusiveDayCount;
}

export type DistributeRangedAmountInput = {
  total: number;
  dayCount: number;
  mode: DuplicateOption | number;
  alreadyDivided: boolean;
};

/** Per-day amount for a **Ranged expense** from total, inclusive day count, and mode. */
export function distributeRangedAmount(
  input: DistributeRangedAmountInput
): number {
  if (input.alreadyDivided) {
    return input.total;
  }
  if (Number(input.mode) === DuplicateOption.split) {
    return Number(
      divideAmountForRangedSplit(input.total, input.dayCount).toFixed(2)
    );
  }
  return input.total;
}

/** Whether the amount field already holds a per-day share (editing ranged split). */
export function resolveAlreadyDividedAmountByDays(
  isEditing: boolean,
  duplOrSplit: DuplicateOption | number,
  pendingFreshSplitDivision: boolean
): boolean {
  let alreadyDividedAmountByDays =
    isEditing && Number(duplOrSplit) === DuplicateOption.split;
  if (pendingFreshSplitDivision) alreadyDividedAmountByDays = false;
  return alreadyDividedAmountByDays;
}

export function formatRangedAmountFieldValue(amount: number): string {
  return amount.toFixed(2);
}

export type CollapseRangeToSingleDayInput = {
  amount: number;
  inclusiveDayCount: number;
  duplOrSplit: DuplicateOption | number;
  alreadyDividedAmountByDays: boolean;
};

/** Amount field value after the user collapses a range back to a single day. */
export function resolveAmountWhenCollapsingRangeToSingleDay(
  input: CollapseRangeToSingleDayInput
): string | null {
  if (Number(input.duplOrSplit) !== DuplicateOption.split) return null;

  // Matches ExpenseForm's two sequential handlers: when both run, the divide
  // call wins because it uses the original amount, not the multiplied value.
  if (!input.alreadyDividedAmountByDays) {
    return formatRangedAmountFieldValue(
      divideAmountForRangedSplit(input.amount, input.inclusiveDayCount)
    );
  }
  return formatRangedAmountFieldValue(
    multiplyAmountForRangedDuplicate(input.amount, input.inclusiveDayCount)
  );
}

/** The numbers a sentence about a **Ranged expense** is written from. */
export type RangedPromptValues = {
  /** What one day of the span costs. */
  perDay: string;
  /** What all days of the span cost together. */
  total: string;
  /** Days of the span, the first and the last included. */
  days: number;
};

/**
 * Writes the sentence of each mode from its numbers. The sums are done here,
 * the words stay with the translations: a sentence put together from
 * fragments reads wrong in every language but the one it was written in.
 */
export type RangedPromptLabels = {
  duplicate: (values: RangedPromptValues) => string;
  split: (values: RangedPromptValues) => string;
};

export type RangedPromptInput = {
  amount: number;
  inclusiveDayCount: number;
  formatAmount: (amount: number) => string;
  labels: RangedPromptLabels;
};

export type RangedSplitPromptInput = RangedPromptInput & {
  alreadyDividedAmountByDays: boolean;
};

/** Copy for **Ranged duplicate** (per-day × days): the amount is one day's. */
export function buildRangedDuplicatePromptString(
  input: RangedPromptInput
): string {
  return input.labels.duplicate({
    perDay: input.formatAmount(input.amount),
    total: input.formatAmount(
      multiplyAmountForRangedDuplicate(input.amount, input.inclusiveDayCount)
    ),
    days: input.inclusiveDayCount,
  });
}

/** Copy for **Ranged split** (new vs already-divided editing). */
export function buildRangedSplitPromptString(
  input: RangedSplitPromptInput
): string {
  // An edited Ranged split holds one day's portion, a new one the total.
  const values = input.alreadyDividedAmountByDays
    ? {
        perDay: input.amount,
        total: multiplyAmountForRangedDuplicate(
          input.amount,
          input.inclusiveDayCount
        ),
      }
    : {
        perDay: divideAmountForRangedSplit(
          input.amount,
          input.inclusiveDayCount
        ),
        total: input.amount,
      };
  return input.labels.split({
    perDay: input.formatAmount(values.perDay),
    total: input.formatAmount(values.total),
    days: input.inclusiveDayCount,
  });
}

/** Picker prompt for duplicate (1), split (2), or empty (0). */
export function buildRangedDuplOrSplitPromptString(
  duplOrSplitNum: number,
  input: RangedSplitPromptInput
): string {
  if (duplOrSplitNum === DuplicateOption.duplicate) {
    return buildRangedDuplicatePromptString(input);
  }
  if (duplOrSplitNum === DuplicateOption.split) {
    return buildRangedSplitPromptString(input);
  }
  return "";
}
