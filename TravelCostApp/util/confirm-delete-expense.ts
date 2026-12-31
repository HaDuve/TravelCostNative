import { Alert } from "react-native";

import { i18n } from "../i18n/i18n";

type ConfirmDeleteExpenseInput = {
  description?: string;
  /** Set when the expense is one day of a ranged expense. */
  rangeId?: string | null;
  onDeleteOne: () => void | Promise<void>;
  onDeleteRange: () => void | Promise<void>;
  onCancel?: () => void;
};

/**
 * One question before an expense is deleted, with its Description. A ranged
 * expense offers both scopes by name; Cancel is always there and never
 * deletes anything.
 */
export function confirmDeleteExpense({
  description,
  rangeId,
  onDeleteOne,
  onDeleteRange,
  onCancel,
}: ConfirmDeleteExpenseInput): void {
  const cancel = {
    text: i18n.t("cancel"),
    style: "cancel" as const,
    onPress: onCancel,
  };

  if (rangeId) {
    Alert.alert(
      i18n.t("deleteRangeTitle"),
      i18n.t("deleteRangeMessage", { description: description ?? "" }),
      [
        {
          text: i18n.t("deleteRangeOneDay"),
          style: "destructive",
          onPress: () => void onDeleteOne(),
        },
        {
          text: i18n.t("deleteRangeAllDays"),
          style: "destructive",
          onPress: () => void onDeleteRange(),
        },
        cancel,
      ],
    );
    return;
  }

  // Under the question stands which Expense it is about: the alert covers it.
  Alert.alert(i18n.t("sureExt"), description?.trim() || undefined, [
    cancel,
    {
      text: i18n.t("delete"),
      style: "destructive",
      onPress: () => void onDeleteOne(),
    },
  ]);
}
