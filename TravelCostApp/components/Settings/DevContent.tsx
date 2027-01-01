import React, { useContext, useEffect, useState } from "react";
import { useInterval } from "../Hooks/useInterval";
import { getOfflineQueue } from "../../util/offline-queue";
import { DEBUG_POLLING_INTERVAL } from "../../confAppConstants";
import { versionCheck, VersionCheckResponse } from "../../util/version";
import { useFocusEffect } from "@react-navigation/native";
import { DateTime } from "luxon";

import { i18n } from "../../i18n/i18n";

import { AuthContext } from "../../store/auth-context";
import { TripContext } from "../../store/trip-context";
import { NetworkContext } from "../../store/network-context";
import { UserContext } from "../../store/user-context";
import { storeExpoPushTokenInTrip } from "../../util/http";
import { ExpoPushToken } from "expo-notifications";
import safeLogError from "../../util/error";
import { showBanner } from "../UI/ToastComponent";
import { OnboardingFlags } from "../../types/onboarding";
import SettingsGroup from "./SettingsGroup";
import SettingsRow from "./SettingsRow";

/** What a developer wants to see about this install. Only in developer mode. */
const DevContent = ({ navigation }) => {
  const authCtx = useContext(AuthContext);
  const tripCtx = useContext(TripContext);
  const netCtx = useContext(NetworkContext);
  const userCtx = useContext(UserContext);
  const isConnected = netCtx.isConnected && netCtx.strongConnection;
  const [latestVersion, setLatestVersion] = useState("");
  const [currentVersion, setCurrentVersion] = useState("");
  const [timeZoneString, setTimeZoneString] = useState("");
  const [DEBUG_tripid, setDEBUG_tripid] = useState("");
  const [DEBUG_uid, setDEBUG_uid] = useState("");
  const [offlineQueue, setOfflineQueue] = useState([]);
  const [isFetching, setIsFetching] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useInterval(
    () => {
      async function asyncGetOfflineQueue() {
        const queue = await getOfflineQueue();
        setOfflineQueue(queue ?? []);
      }
      asyncGetOfflineQueue();
    },
    DEBUG_POLLING_INTERVAL,
    true,
  );

  useEffect(() => {
    setDEBUG_tripid(tripCtx.tripid);
    setDEBUG_uid(authCtx.uid);
  }, [tripCtx.tripid, authCtx.uid]);

  useEffect(() => {
    async function checkVersion() {
      if (isConnected) {
        const data: VersionCheckResponse = await versionCheck();
        const latestVersion = data?.latestVersion;
        const currentVersion = data?.currentVersion;
        if (!latestVersion || !currentVersion) return;
        setLatestVersion(latestVersion);
        setCurrentVersion(currentVersion);
      }
    }
    checkVersion();
  }, [isConnected]);

  // Show detailed timezone info
  useFocusEffect(
    React.useCallback(() => {
      // checking timezone in DEV MODE
      const timeZone =
        DateTime.now().setLocale(i18n.locale).toLocaleString({
          weekday: "short",
          month: "short",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }) +
        " " +
        DateTime.now().zoneName +
        " " +
        DateTime.now().toFormat("ZZZZ");
      setTimeZoneString(timeZone);
    }, []),
  );

  const queued = (offlineQueue ?? []).filter((item) => item.expense);

  return (
    <SettingsGroup
      title="Developer"
      message={errorMessage ? { text: errorMessage, isError: true } : null}
      testID="settings-dev"
    >
      <SettingsRow
        label="Version"
        value={currentVersion || "?"}
        hint={latestVersion ? `Latest: ${latestVersion}` : undefined}
      />
      <SettingsRow label="Trip" hint={DEBUG_tripid} />
      <SettingsRow label="User" hint={DEBUG_uid} />
      <SettingsRow label="Time zone" hint={timeZoneString} />
      <SettingsRow
        label={i18n.t("devOfflineQueue")}
        value={String(queued.length)}
        hint={
          queued.length > 0
            ? queued
                .map(
                  (item, index) =>
                    `${index + 1} ${item.type} ${
                      item.expense?.expenseData?.description ?? ""
                    }`,
                )
                .join("\n")
            : undefined
        }
      />
      <SettingsRow
        label="Show ad banner"
        icon="megaphone-outline"
        onPress={async () => {
          navigation.navigate("RecentExpenses");
          const onboardingFlags: OnboardingFlags = {
            freshlyCreated: userCtx.freshlyCreated,
          };
          await showBanner(navigation, onboardingFlags);
        }}
      />
      <SettingsRow
        label="Store a test push token"
        icon="notifications-outline"
        isBusy={isFetching}
        onPress={async () => {
          setIsFetching(true);
          setErrorMessage("");
          // testing the expo token routine
          try {
            const token: ExpoPushToken = {
              data: "ExponentPushToken[3s-g4nEpxTm6ATLeXpKESm]",
              type: "expo",
            };
            // granted so we want to save the token in the trip
            await storeExpoPushTokenInTrip(token, "");
          } catch (error) {
            const message = safeLogError(error);
            setErrorMessage(message);
          }
          setIsFetching(false);
        }}
      />
    </SettingsGroup>
  );
};

export default DevContent;
