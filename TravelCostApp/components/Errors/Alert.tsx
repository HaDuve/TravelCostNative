import { Alert } from "react-native";

import { i18n } from "../../i18n/i18n";

/** Asks before something is lost: Cancel, and a red button that names the action. */
export function alertDestructive(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
) {
  return Alert.alert(title, message, [
    { text: i18n.t("cancel"), style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}
