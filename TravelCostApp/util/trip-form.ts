import { MAX_JS_NUMBER } from "../confAppConstants";
import type { TripData } from "../types/trip";
import { daysBetween } from "./date";
import { hasDailyBudget, hasTotalBudget } from "./budget-free";

export type TripFormMode = "promote" | "addAnother" | "edit";

export type TripFormRouteParams = {
  tripId?: string;
  mode?: TripFormMode | string;
};

export type TripFormValues = {
  tripName: string;
  tripCurrency: string;
  totalBudget: string;
  dailyBudget: string;
  isDynamicDailyBudget: boolean;
  startDate: string;
  endDate: string;
};

const amountToInput = (amount: string | number | null | undefined): string => {
  const isUnset =
    !amount || String(amount) === "0" || Number(amount) >= MAX_JS_NUMBER;
  return isUnset ? "" : String(amount);
};

/** What the form shows for a trip; an amount that is not set is an empty field. */
export function tripToFormValues(
  trip: TripData,
  fallbackCurrency: string
): TripFormValues {
  return {
    tripName: trip.tripName ?? "",
    tripCurrency: trip.tripCurrency || fallbackCurrency,
    totalBudget: amountToInput(trip.totalBudget),
    dailyBudget: amountToInput(trip.dailyBudget),
    isDynamicDailyBudget: trip.isDynamicDailyBudget === true,
    startDate: trip.startDate ?? "",
    endDate: trip.endDate ?? "",
  };
}

/** Days of the trip, first and last included; null without both dates. */
export function countTripFormDays(
  dates: Pick<TripFormValues, "startDate" | "endDate">
): number | null {
  if (!dates.startDate || !dates.endDate) return null;
  return daysBetween(new Date(dates.endDate), new Date(dates.startDate)) + 1;
}

/**
 * The amount that makes one budget field match the other over the trip's days,
 * or null when it cannot be worked out or is what the field already says.
 */
export function suggestTripFormAmount(
  field: "totalBudget" | "dailyBudget",
  values: TripFormValues
): string | null {
  const days = countTripFormDays(values);
  const known = Number(
    field === "totalBudget" ? values.dailyBudget : values.totalBudget
  );
  if (!days || !(known > 0) || known >= MAX_JS_NUMBER) return null;
  const amount = +(field === "totalBudget" ? known * days : known / days).toFixed(
    2
  );
  return amount === Number(values[field]) ? null : String(amount);
}

export type TripFormProblem = {
  fields: (keyof TripFormValues)[];
  messageKey: string;
};

/** The first thing to correct before the trip can be saved, null when fine. */
export function findTripFormProblem(trip: TripData): TripFormProblem | null {
  if (!trip.tripName?.trim()) {
    return { fields: ["tripName"], messageKey: "enterNameAlert" };
  }

  const isAmount = (value: string | undefined) =>
    Number(value) >= 0 && Number(value) < MAX_JS_NUMBER;
  if (!isAmount(trip.totalBudget)) {
    return { fields: ["totalBudget"], messageKey: "enterTotalBudgetNumber" };
  }

  if (trip.isDynamicDailyBudget) {
    if (!hasTotalBudget(trip)) {
      return { fields: ["totalBudget"], messageKey: "enterTotalBudgetNumber" };
    }
    if (!trip.endDate) {
      return { fields: ["endDate"], messageKey: "tripFormDynamicNeedsDates" };
    }
  } else if (
    !isAmount(trip.dailyBudget) ||
    (hasTotalBudget(trip) &&
      hasDailyBudget(trip) &&
      Number(trip.totalBudget) < Number(trip.dailyBudget))
  ) {
    return {
      fields: ["totalBudget", "dailyBudget"],
      messageKey: "enterBudgetAlert",
    };
  }

  if (!trip.tripCurrency) {
    return { fields: ["tripCurrency"], messageKey: "selectCurrencyAlert" };
  }
  return null;
}

/** Resolve Trip form mode from navigation params + loaded trip flags. */
export function resolveTripFormMode(
  params: TripFormRouteParams | null | undefined,
  trip?: Pick<TripData, "isImplicitDefault"> | null
): TripFormMode {
  const mode = params?.mode;
  if (mode === "promote") return "promote";
  if (mode === "addAnother") return "addAnother";
  if (mode === "edit") return "edit";

  const tripId = params?.tripId;
  if (tripId) {
    if (trip?.isImplicitDefault === true) return "promote";
    return "edit";
  }
  return "addAnother";
}

/** Optional accordion fields already set → auto-expand on edit. */
export function hasOptionalTripFormValues(
  trip: Pick<
    TripData,
    | "dailyBudget"
    | "totalBudget"
    | "startDate"
    | "endDate"
    | "isDynamicDailyBudget"
  > | null
  | undefined
): boolean {
  if (!trip) return false;
  if (hasDailyBudget(trip) || hasTotalBudget(trip)) return true;
  if (trip.isDynamicDailyBudget) return true;
  if (trip.startDate && String(trip.startDate).trim().length > 0) return true;
  if (trip.endDate && String(trip.endDate).trim().length > 0) return true;
  return false;
}

export type BuildTripFormSubmitInput = {
  mode: TripFormMode;
  tripName: string;
  tripCurrency: string;
  totalBudget: string;
  dailyBudget: string;
  isDynamicDailyBudget: boolean;
  startDate?: string | null;
  endDate?: string | null;
  tripid?: string;
  /** When true, naming graduates an implicit default trip even if mode resolved as edit. */
  wasImplicitDefault?: boolean;
};

/**
 * Build trip payload for promote / add-another / edit.
 * Does not invent dates or daily-from-total without dates.
 * Promote (or naming a previously implicit trip) clears isImplicitDefault.
 */
export function buildTripFormSubmitData(
  input: BuildTripFormSubmitInput
): TripData {
  const startDate =
    input.startDate && String(input.startDate).trim().length > 0
      ? String(input.startDate).trim()
      : undefined;
  const endDate =
    input.endDate && String(input.endDate).trim().length > 0
      ? String(input.endDate).trim()
      : undefined;

  let dailyBudget = input.dailyBudget?.trim() ?? "";
  let totalBudget = input.totalBudget?.trim() ?? "";

  if (
    !dailyBudget &&
    totalBudget &&
    startDate &&
    endDate &&
    !input.isDynamicDailyBudget
  ) {
    const diffDays = daysBetween(new Date(endDate), new Date(startDate)) + 1;
    if (diffDays > 0 && Number(totalBudget) > 0) {
      dailyBudget = (Number(totalBudget) / diffDays).toFixed(2);
    }
  }

  if (!totalBudget) totalBudget = "0";
  if (!dailyBudget) dailyBudget = "0";

  // Roster writes go through putTravelerInTrip — never via trip metadata PATCH.
  const tripData: TripData = {
    tripName: input.tripName,
    tripCurrency: input.tripCurrency,
    totalBudget,
    dailyBudget,
    isDynamicDailyBudget: input.isDynamicDailyBudget,
  };

  if (startDate) tripData.startDate = startDate;
  if (endDate) tripData.endDate = endDate;
  if (input.tripid) tripData.tripid = input.tripid;

  if (input.mode === "promote" || input.wasImplicitDefault === true) {
    tripData.isImplicitDefault = false;
  }

  return tripData;
}

/** Whether changing trip currency requires a confirm step. */
export function shouldConfirmCurrencyChange(options: {
  isEditing: boolean;
  expenseCount: number;
}): boolean {
  // Edit always confirms (expenseCtx may be Active trip only).
  if (options.isEditing) return true;
  return options.expenseCount > 0;
}
