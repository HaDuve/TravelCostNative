/* eslint-disable react/prop-types */
import {
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import {
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import uniqBy from "lodash.uniqby";
import ProfileToolbar from "../components/ManageProfile/ProfileToolbar";
import MyBudgetsHubActions from "../components/ProfileOutput/MyBudgetsHubActions";
import TripListRow from "../components/ProfileOutput/TripListRow";
import FeedbackForm from "../components/FeedbackForm/FeedbackForm";
import TabScreenHeader from "../components/layout/TabScreenHeader";
import { Colors, Type } from "../constants/theme";
import { TripContext } from "../store/trip-context";
import { UserContext } from "../store/user-context";

import { i18n } from "../i18n/i18n";
import React from "react";
import LoadingBarOverlay from "../components/UI/LoadingBarOverlay";
import LoadingOverlay from "../components/UI/LoadingOverlay";
import { AuthContext } from "../store/auth-context";
import { secureStoreGetItem } from "../store/secure-storage";
import { storeExpoPushTokenInTrip } from "../util/http";

import { useFocusEffect } from "@react-navigation/native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { ExpoPushToken } from "expo-notifications";
// Branch.io removed
import Purchases from "react-native-purchases";
import { setAttributesAsync } from "../components/Premium/PremiumConstants";
import { getMMKVObject, MMKV_KEYS, setMMKVObject } from "../store/mmkv";
import { NetworkContext } from "../store/network-context";
import { useLayoutProfile } from "../store/layout-context";
import GetLocalPriceButton from "../components/Settings/GetLocalPriceButton";
import ActionRow from "../components/UI/ActionRow";
import { ActionRowGrid } from "../components/UI/ActionRowStack";
import { trackEvent } from "../util/vexo-tracking";
import { VexoEvents } from "../util/vexo-constants";
import { useTripListLeave } from "../components/ProfileOutput/use-trip-list-leave";
import { useSwitchTrip } from "../components/ProfileOutput/use-switch-trip";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function registerForPushNotificationsAsync() {
  let token: ExpoPushToken;
  if (Device.isDevice) {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      if (getMMKVObject(MMKV_KEYS.EXPO_PUSH_ASK)?.never) return;
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      // Notification permissions not granted - silently return without showing alert
      return;
    }
    // todo implement a later get if device is offline

    try {
      token = await Notifications.getExpoPushTokenAsync({
        projectId: Constants.expoConfig.extra.eas.projectId,
      });
      // granted so we want to save the token in the trip
      await storeExpoPushTokenInTrip(token, "");
    } catch {
      setMMKVObject(MMKV_KEYS.EXPO_PUSH_TOKEN_STATUS, { failed: true });
    }
  } else {
  }

  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: Colors.tint2,
    });
  }

  return token;
}

async function storeToken() {
  try {
    const token: ExpoPushToken = await Notifications.getExpoPushTokenAsync({
      projectId: Constants.expoConfig.extra.eas.projectId,
    });
    await storeExpoPushTokenInTrip(token, "");
  } catch (error) {
    setMMKVObject(MMKV_KEYS.EXPO_PUSH_TOKEN_STATUS, { failed: true });
  }
}

const ProfileScreen = ({ navigation }) => {
  const userCtx = useContext(UserContext);
  const tripCtx = useContext(TripContext);
  const authCtx = useContext(AuthContext);
  const uid = authCtx.uid;
  const layout = useLayoutProfile();
  const netCtx = useContext(NetworkContext);
  const isConnected = netCtx.isConnected && netCtx.strongConnection;

  const [tripHistory, setTripHistory] = useState([]);
  const [isFetchingLogout, setIsFetchingLogout] = useState(false);
  const [isFeedbackModalVisible, setIsFeedbackModalVisible] = useState(false);

  const { canLeave, closeRow, onLeavePress, setRowRef } =
    useTripListLeave(tripHistory);
  const { switchTrip, switchingTripId } = useSwitchTrip();

  // possible future use of notification display
  const [expoPushToken, setExpoPushToken] = useState("");
  const [notification, setNotification] =
    useState<Notifications.Notification>(null);
  const notificationListener = useRef<Notifications.EventSubscription>(null);
  const responseListener = useRef<Notifications.EventSubscription>(null);

  useEffect(() => {
    registerForPushNotificationsAsync()
      .then((pushToken: ExpoPushToken) => {
        if (!pushToken) return;
        const token = pushToken.data;
        setExpoPushToken(token);
      })
      .catch((e) => Alert.alert(e, e.message));

    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        setNotification(notification);
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {});

    return () => {
      Notifications.removeNotificationSubscription(
        notificationListener.current,
      );
      Notifications.removeNotificationSubscription(responseListener.current);
    };
  }, []);

  useEffect(() => {
    if (!isConnected) return;
    const status = getMMKVObject(MMKV_KEYS.EXPO_PUSH_TOKEN_STATUS);
    if (status?.failed) {
      setMMKVObject(MMKV_KEYS.EXPO_PUSH_TOKEN_STATUS, null);
      storeToken();
    }
  }, [isConnected]);

  const [emailString, setEmailString] = useState("");
  async function getEmail() {
    const email = await secureStoreGetItem("ENCM");
    if (email) {
      setEmailString(email);
    }
  }

  useEffect(() => {
    userCtx.loadUserNameFromStorage();
  }, []);
  useFocusEffect(() => {
    userCtx.loadUserNameFromStorage();
  });
  useFocusEffect(() => {
    getEmail();
  });
  useFocusEffect(() => {
    setAttributesAsync(emailString, userCtx.userName);
  });
  useEffect(() => {
    setAttributesAsync(emailString, userCtx.userName);
  }, [emailString, userCtx.userName]);
  useEffect(() => {
    getEmail();
  }, []);
  useEffect(() => {
    async function setAttributesAsync() {
      try {
        if (emailString) await Purchases.setAttributes({ email: emailString });
        if (userCtx.userName)
          await Purchases.setAttributes({ name: userCtx.userName });
        if (!isConnected) return;
        // Branch.io removed - no campaign tracking
      } catch (error) {
        //   "setAttributesAsync - Settings - ForRevCat ~ error:",
        //   error
        // );
      }
    }
    setAttributesAsync();
  }, [emailString, userCtx.userName, isConnected]);

  function onSummaryHandler() {
    trackEvent(VexoEvents.VIEW_TRIP_SUMMARY_PRESSED);
    navigation.navigate("TripSummary");
  }

  useEffect(() => {
    setTripHistory(userCtx.tripHistory);
    async function fetchHistory() {
      if (!userCtx.tripHistory || userCtx.tripHistory?.length < 1) {
        await userCtx.updateTripHistory();
      }
    }
    fetchHistory();
  }, [userCtx]);

  const gutter = layout.space(3);

  const listHeader = (
    <View testID="profile-scroll-header">
      <MyBudgetsHubActions
        onAddAnother={() =>
          navigation.navigate("ManageTrip", { mode: "addAnother" })
        }
        onJoin={() => navigation.navigate("Join")}
      />
      <Text
        style={[styles.tripListTitle, { marginTop: layout.space(5) }]}
        accessibilityRole="header"
      >
        {i18n.t("myBudgets")}
      </Text>
    </View>
  );

  const listFooter = (
    <View
      style={{ marginTop: layout.space(5), marginBottom: layout.space(5) }}
    >
      <ActionRowGrid
        testID="profile-action-grid"
        items={[
          {
            key: "summary",
            render: () => (
              <ActionRow
                testID="my-budgets-summary"
                label={i18n.t("summary")}
                hint={i18n.t("summaryHint")}
                icon="document-text-outline"
                onPress={onSummaryHandler}
              />
            ),
          },
          {
            key: "local-price",
            ...(layout.isDesktop && { column: "left" as const }),
            render: () => <GetLocalPriceButton navigation={navigation} />,
          },
          {
            key: "feedback",
            // the local price row can be hidden and would leave this column empty
            ...(layout.isDesktop && { column: "right" as const }),
            render: () => (
              <ActionRow
                testID="profile-feedback"
                label={i18n.t("supportFeedbackLabel")}
                hint={i18n.t("supportFeedbackHint")}
                icon="chatbubble-ellipses-outline"
                showChevron={false}
                onPress={() => {
                  trackEvent(VexoEvents.FEEDBACK_BUTTON_PRESSED);
                  setIsFeedbackModalVisible(true);
                }}
              />
            ),
          },
        ]}
      />
    </View>
  );

  const renderTripItem = useCallback(
    ({ item, index }) => {
      if (!item) return null;
      if (!(typeof item === "string" || item instanceof String)) return null;
      const tripid = item as string;
      return (
        <TripListRow
          tripid={tripid}
          trips={tripHistory}
          index={index}
          canLeave={canLeave}
          onLeavePress={onLeavePress}
          onSwipeableOpen={closeRow}
          setRowRef={setRowRef}
          onSwitch={switchTrip}
          switchingTripId={switchingTripId}
        />
      );
    },
    [
      tripHistory,
      canLeave,
      onLeavePress,
      closeRow,
      setRowRef,
      switchTrip,
      switchingTripId,
    ],
  );

  const uniqTrips = uniqBy(tripHistory ?? []);
  const tripListEmpty = useMemo(() => <LoadingOverlay />, []);

  if (isFetchingLogout)
    return (
      <LoadingBarOverlay customText={i18n.t("loggingOut")}></LoadingBarOverlay>
    );

  return (
    <View style={styles.container}>
      <TabScreenHeader
        testID="profile-header"
        titleTestID="profile-title"
        title={i18n.t("budgetsTab")}
        metaLabel={userCtx.userName}
        trailing={
          <ProfileToolbar
            navigation={navigation}
            setIsFetchingLogout={setIsFetchingLogout}
          />
        }
      />
      <FlatList
        testID="profile-scroll"
        data={uniqTrips}
        keyExtractor={(item) => {
          if (typeof item === "string" || item instanceof String)
            return item as string;
          return item.tripid + item.tripName;
        }}
        renderItem={renderTripItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={tripListEmpty}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: gutter, paddingTop: layout.space(1) },
          layout.breakpoint !== "narrow" && {
            width: "100%",
            maxWidth: layout.contentMaxWidth,
            alignSelf: "center",
          },
        ]}
        ListFooterComponent={listFooter}
      />

      <FeedbackForm
        isVisible={isFeedbackModalVisible}
        onClose={() => setIsFeedbackModalVisible(false)}
      />
    </View>
  );
};

export default ProfileScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  scrollContent: {
    flexGrow: 1,
  },
  tripListTitle: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    // lines up with the text inside the cards
    marginHorizontal: 16,
    marginBottom: 2,
  },
});
