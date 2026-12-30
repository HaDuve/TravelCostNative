import React from "react";
import type { StyleProp, ViewStyle } from "react-native";

import { i18n } from "../../i18n/i18n";
import ActionRow from "../UI/ActionRow";
import { useSyncAllData, type SyncAllStatus } from "./use-sync-all-data";

// Shown in the row itself: toasts are hidden behind the Settings modal on iOS.
const HINT_KEYS: Record<SyncAllStatus, string> = {
  idle: "syncAllDataHint",
  syncing: "syncAllDataRunning",
  done: "syncAllDataDone",
  unsent: "syncAllDataUnsent",
  failed: "syncAllDataFailed",
};

export default function SyncAllDataRow({
  style,
}: {
  style?: StyleProp<ViewStyle>;
}) {
  const { syncAllData, status } = useSyncAllData();

  return (
    <ActionRow
      testID="settings-sync-all-data"
      style={style}
      label={i18n.t("syncAllData")}
      hint={i18n.t(HINT_KEYS[status])}
      icon={status === "done" ? "checkmark-circle-outline" : "sync-outline"}
      showChevron={false}
      disabled={status === "syncing"}
      onPress={() => void syncAllData()}
    />
  );
}
