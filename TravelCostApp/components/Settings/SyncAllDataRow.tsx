import React from "react";

import { i18n } from "../../i18n/i18n";
import SettingsRow from "./SettingsRow";
import { useSyncAllData, type SyncAllStatus } from "./use-sync-all-data";

// Shown in the row itself: toasts are hidden behind the Settings modal on iOS.
const HINT_KEYS: Record<SyncAllStatus, string> = {
  idle: "syncAllDataHint",
  syncing: "syncAllDataRunning",
  done: "syncAllDataDone",
  unsent: "syncAllDataUnsent",
  failed: "syncAllDataFailed",
};

export default function SyncAllDataRow() {
  const { syncAllData, status } = useSyncAllData();

  return (
    <SettingsRow
      testID="settings-sync-all-data"
      label={i18n.t("syncAllData")}
      hint={i18n.t(HINT_KEYS[status])}
      // The hint changes while the row is watched: the row keeps its height.
      hintRoomFor={Object.values(HINT_KEYS).map((key) => i18n.t(key))}
      isHintError={status === "failed"}
      icon={status === "done" ? "checkmark-circle-outline" : "sync-outline"}
      isBusy={status === "syncing"}
      onPress={() => void syncAllData()}
    />
  );
}
