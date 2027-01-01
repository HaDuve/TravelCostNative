import React from "react";

import { i18n } from "../../i18n/i18n";

import ActionRow from "./ActionRow";
import { ControlFrame } from "../layout/ContentFrame";
import { useLayoutProfile } from "../../store/layout-context";
import { useNavigation } from "@react-navigation/native";
import { DateTime } from "luxon";
import PropTypes from "prop-types";
import {
  getEarliestDate,
  getLatestDate,
  isIsoDate,
  toShortFormat,
} from "../../util/date";
import type { ActionRowAction } from "./ActionRowStack";

type NavigateFn = (
  screen: string,
  params: Record<string, string>
) => void;

/**
 * The day an Expense is added to from a list of Expenses: the day they all
 * are on. A list over several days, such as a month, a category or a search,
 * has no such day.
 */
export function dayOfExpenses(dateISOs: string[]): string | null {
  const earliest = getEarliestDate(dateISOs);
  const latest = getLatestDate(dateISOs);
  if (!isIsoDate(earliest) || !isIsoDate(latest)) return null;
  return DateTime.fromISO(earliest).hasSame(DateTime.fromISO(latest), "day")
    ? earliest
    : null;
}

export function buildAddExpenseHereAction(
  dayISO: string | null | undefined,
  navigate: NavigateFn
): ActionRowAction | null {
  if (!isIsoDate(dayISO)) {
    return null;
  }

  return {
    testID: "add-expense-here",
    tier: "primary",
    label: i18n.t("addExp"),
    hint: i18n.t("addExpHereHint", {
      date: toShortFormat(DateTime.fromISO(dayISO)),
    }),
    icon: "add-circle-outline",
    onPress: () => {
      navigate("ManageExpense", {
        pickedCat: "undefined",
        dateISO: dayISO,
      });
    },
  };
}

const AddExpenseHereButton = ({ dayISO }) => {
  const navigation = useNavigation();
  const layout = useLayoutProfile();
  const action = buildAddExpenseHereAction(dayISO, (screen, params) =>
    navigation.navigate(screen as never, params as never)
  );

  if (!action) {
    return null;
  }

  return (
    <ControlFrame layout={layout} testID="add-expense-here-frame">
      <ActionRow
        testID={action.testID}
        tier={action.tier}
        label={action.label}
        hint={action.hint}
        icon={action.icon}
        onPress={action.onPress}
        showChevron={false}
      />
    </ControlFrame>
  );
};

export default AddExpenseHereButton;

AddExpenseHereButton.propTypes = {
  dayISO: PropTypes.string,
};
