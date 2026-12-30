import React, { useContext, useEffect, useState } from "react";
import { Alert } from "react-native";
import Toast from "react-native-toast-message";

import { useSignOut } from "../../hooks/useSignOut";
import { i18n } from "../../i18n/i18n";
import { NetworkContext } from "../../store/network-context";
import { secureStoreGetItem } from "../../store/secure-storage";
import { UserContext } from "../../store/user-context";
import { deleteAccount } from "../../util/auth";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import { alertDestructive } from "../Errors/Alert";
import SettingsGroup, { type SettingsMessage } from "./SettingsGroup";
import SettingsRow from "./SettingsRow";
import SyncAllDataRow from "./SyncAllDataRow";

/** The data of the signed-in account: download it again, or delete it all. */
const AccountGroup = () => {
  const { isConnected } = useContext(NetworkContext);
  const { isPremium } = useContext(UserContext);
  const signOut = useSignOut();
  const [email, setEmail] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState<SettingsMessage | null>(null);

  useEffect(() => {
    secureStoreGetItem("ENCM").then((stored) => setEmail(stored || ""));
  }, []);

  const confirmDelete = async () => {
    trackEvent(VexoEvents.DELETE_ACCOUNT_PRESSED);
    setMessage(null);
    setIsDeleting(true);
    const result = await deleteAccount();
    if (result === "deleted") {
      await signOut();
      Toast.show({ type: "success", text1: i18n.t("toastAccDeleted") });
      return;
    }
    setIsDeleting(false);
    setMessage({
      text: i18n.t(
        result === "loginAgain"
          ? "deleteAccountLoginAgain"
          : "deleteAccountFailed",
      ),
      isError: true,
    });
  };

  const askToDelete = () => {
    if (!isConnected) {
      Alert.alert(i18n.t("noConnection"), i18n.t("checkConnectionError"));
      return;
    }
    const consequences = [i18n.t("deleteAccountText")];
    if (isPremium) consequences.push(i18n.t("deleteAccountPremium"));
    alertDestructive(
      i18n.t("deleteAccountTitle"),
      consequences.join("\n\n"),
      i18n.t("delete"),
      confirmDelete,
    );
  };

  return (
    <SettingsGroup
      title={i18n.t("settingsGroupAccount")}
      message={message}
      testID="settings-account"
    >
      <SyncAllDataRow />
      <SettingsRow
        testID="settings-delete-account"
        tone="destructive"
        label={i18n.t("deleteAccount")}
        hint={email || undefined}
        isBusy={isDeleting}
        onPress={askToDelete}
      />
    </SettingsGroup>
  );
};

export default AccountGroup;
