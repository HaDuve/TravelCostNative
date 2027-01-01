import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { MemoizedExpensesOutput } from "../components/ExpensesOutput/ExpensesOutput";
import ErrorOverlay from "../components/UI/ErrorOverlay";
import MiniSyncIndicator from "../components/UI/MiniSyncIndicator";
import TripPeriodChrome from "../components/layout/TripPeriodChrome";
import TabPage from "../components/layout/TabPage";
import { MemoizedExpensesOverview } from "../components/ExpensesOutput/ExpensesOverview";
import { AuthContext } from "../store/auth-context";
import {
  ExpenseContextType,
  ExpensesContext,
  RangeString,
} from "../store/expenses-context";
import { TripContext, TripContextType } from "../store/trip-context";
import { UserContext } from "../store/user-context";
import { getOfflineQueue } from "../util/offline-queue";
import { fetchTravelerIsTouched } from "../util/http";

import { StyleSheet, View, RefreshControl } from "react-native";
import { Colors, scaled } from "../constants/theme";
import ExpensesSummary from "../components/ExpensesOutput/ExpensesSummary";
import RoundIconButton from "../components/UI/RoundIconButton";
import AddExpenseButton from "../components/ManageExpense/AddExpenseButton";
import FirstDayGoal from "../components/Premium/FirstDayGoal";
import TrialStep from "../components/Premium/TrialStep";
import NamingBanner from "../components/UI/NamingBanner";
import { DateTime } from "luxon";

import { i18n } from "../i18n/i18n";

import { useInterval } from "../components/Hooks/useInterval";
import {
  DEBUG_POLLING_INTERVAL,
  MAX_EXPENSES_RENDER,
} from "../confAppConstants";
import { fetchAndSetExpenses } from "../components/ExpensesOutput/RecentExpensesUtil";
import { toWeekdayDateLabel } from "../util/dateTime";
import { useScrollToTop } from "@react-navigation/native";
import { isForeground } from "../util/appState";
import PropTypes from "prop-types";
import { NetworkContext } from "../store/network-context";
import { sendOfflineQueue } from "../util/offline-queue";
import * as Haptics from "expo-haptics";
import { SettingsContext } from "../store/settings-context";
import { memo } from "react";
import { getMMKVObject, MMKV_KEYS } from "../store/mmkv";
import { useEmptyPeriodText } from "../hooks/useEmptyPeriodText";
import { useFirstExpensesOffer } from "../hooks/useFirstExpensesOffer";
import { useLayoutProfile } from "../store/layout-context";
import {
  periodRowOffset,
  PINNED_HEADER_FADE_HEIGHT,
  tripPeriodLayoutTokens,
} from "../styles/trip-period-layout-tokens";
import { openPaywall } from "../util/paywall";
import { useSyncPremiumTrips } from "../util/nomad-limit";
import { premiumMoments } from "../util/premium-moments";
import { refreshWithToast } from "../util/refreshWithToast";
import {
  dismissNamingBanner,
  dismissNamingBannerAfterFirstExpense,
  isNamingBannerDismissed,
  shouldShowNamingBanner,
} from "../util/naming-banner";
import { tripHeaderName } from "../util/trip-display-name";

function RecentExpenses({ navigation }) {
  const expensesCtx = useContext(ExpensesContext);
  const authCtx = useContext(AuthContext);
  const uid = authCtx.uid;
  const userCtx = useContext(UserContext);
  const tripCtx = useContext(TripContext);
  const tripid = tripCtx.tripid;
  const layout = useLayoutProfile();
  const emptyText = useEmptyPeriodText();
  const netCtx = useContext(NetworkContext);
  const isOnline = netCtx.isConnected && netCtx.strongConnection;
  const { settings } = useContext(SettingsContext);
  const listRef = React.useRef(null);
  useScrollToTop(listRef);

  //wrap fetchAndSetExpenses in a callback
  const fetchExpenses = useCallback(
    async (
      showRefIndicator: boolean,
      showAnyIndicator: boolean,
      setIsFetching: (isFetching: boolean) => void,
      setRefreshing: (isRefreshing: boolean) => void,
      expensesCtx: ExpenseContextType,
      tripid: string,
      uid: string,
    ) => {
      await fetchAndSetExpenses(
        showRefIndicator,
        showAnyIndicator,
        setIsFetching,
        setRefreshing,
        expensesCtx,
        tripid,
        uid,
      );
    },
    [],
  );
  const getExpenses = useCallback(
    async (
      showRefIndicator = false,
      showAnyIndicator = false,
      ignoreTouched = false,
    ) => {
      // if (ignoreTouched)
      // check offlinemode
      const online = netCtx.isConnected && netCtx.strongConnection;
      const offlineQueue = getMMKVObject(MMKV_KEYS.OFFLINE_QUEUE);
      const queueBlocked = offlineQueue && offlineQueue?.length > 0;

      if (userCtx.isSendingOfflineQueueMutex) {
        return;
      }

      if (!online) {
        await expensesCtx.loadExpensesFromStorage();
        return;
      }

      if (queueBlocked) {
        await sendOfflineQueue(
          userCtx.isSendingOfflineQueueMutex,
          userCtx.setIsSendingOfflineQueueMutex,
          { updateExpenseId: expensesCtx.updateExpenseId },
        );
        const queueAfterSync = getMMKVObject(MMKV_KEYS.OFFLINE_QUEUE) || [];
        if (queueAfterSync.length > 0) {
          return;
        }
      }
      // checking isTouched or firstLoad
      const isTouched =
        ignoreTouched || (await fetchTravelerIsTouched(tripid, uid));
      if (!isTouched) {
        setRefreshing(false);
        setIsFetching(false);
        return;
      }
      // fetch and set expenses

      await fetchExpenses(
        showRefIndicator,
        showAnyIndicator,
        setIsFetching,
        setRefreshing,
        expensesCtx,
        tripid,
        uid,
      );
    },
    [
      // expensesCtx, // commented because react native does weird stuff with objects in dependencies
      fetchExpenses,
      netCtx.isConnected,
      netCtx.strongConnection,
      // tripCtx,
      tripid,
      uid,
      userCtx.isSendingOfflineQueueMutex,
    ],
  );

  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState();

  const PeriodValue = userCtx.periodName;

  const [dateTimeString, setDateTimeString] = useState(() =>
    toWeekdayDateLabel(DateTime.now()),
  );
  // Several Expenses are picked at once, from the header or by a long press.
  const [isSelecting, setIsSelecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    // check if we have a offline queue
    const offlineQueue = await getOfflineQueue();
    // if we have a offline queue return
    if (offlineQueue && offlineQueue?.length > 0) {
      return;
    }

    try {
      await refreshWithToast({
        showRefIndicator: true,
        showAnyIndicator: true,
        setIsFetching,
        setRefreshing,
        expensesCtx,
        tripid,
        uid,
      });
    } catch (error) {
      // Error handling is done in refreshWithToast
    }
  }, [expensesCtx, tripid, uid, setIsFetching, setRefreshing]);

  // strong connection state
  const [offlineString, setOfflineString] = useState("");
  const lastConnectionSpeedInMbps = netCtx.lastConnectionSpeedInMbps ?? 0;
  const showInternetSpeed = settings.showInternetSpeed;
  const connectionSpeedString = showInternetSpeed
    ? lastConnectionSpeedInMbps?.toFixed(2) +
      ` ${i18n.t("megaBytePerSecond")}`
    : "";
  const isOffline = !isOnline && !netCtx.isConnected;
  // set in useEffect
  useEffect(() => {
    if (isOnline) {
      setOfflineString(connectionSpeedString);
    } else {
      if (netCtx.isConnected && !netCtx.strongConnection) {
        setOfflineString(connectionSpeedString);
      } else setOfflineString(i18n.t("offlineMode"));
    }
  }, [
    isOnline,
    netCtx.isConnected,
    netCtx.strongConnection,
    connectionSpeedString,
  ]);

  const [loadedOnce, setLoadedOnce] = useState(false);
  const tripExpenseCount = expensesCtx.expenses?.length ?? 0;
  useFirstExpensesOffer(navigation, tripExpenseCount);
  const [namingBannerDismissed, setNamingBannerDismissed] = useState(() =>
    isNamingBannerDismissed(tripid),
  );

  useEffect(() => {
    setNamingBannerDismissed(isNamingBannerDismissed(tripid));
  }, [tripid]);

  useEffect(() => {
    if (!tripCtx.isImplicitDefault) return;
    if (tripExpenseCount < 1) return;
    dismissNamingBannerAfterFirstExpense(
      tripid,
      tripExpenseCount,
      tripCtx.isImplicitDefault,
    );
    setNamingBannerDismissed(true);
  }, [tripExpenseCount, tripCtx.isImplicitDefault, tripid]);

  const showNamingBanner = shouldShowNamingBanner({
    isImplicitDefault: tripCtx.isImplicitDefault === true,
    isDismissed: namingBannerDismissed,
    expenseCount: tripExpenseCount,
  });

  useSyncPremiumTrips();

  // Only for someone new: their first budget, still empty.
  const [isGoalAsked, setIsGoalAsked] = useState(
    () => premiumMoments().isGoalAsked === true,
  );
  const showGoalQuestion =
    !isGoalAsked &&
    !userCtx.isPremium &&
    isOnline &&
    loadedOnce &&
    tripExpenseCount === 0 &&
    (userCtx.tripHistory?.length ?? 0) <= 1;

  const handleNameIt = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate("ManageTrip", {
      tripId: tripid,
      mode: "promote",
    });
  }, [navigation, tripid]);

  const handleNamingLater = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    dismissNamingBanner(tripid);
    setNamingBannerDismissed(true);
  }, [tripid]);

  const handleEmptyCtaPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (settings.skipCategoryScreen) {
      navigation.navigate("ManageExpense", { pickedCat: "undefined" });
    } else {
      navigation.navigate("CategoryPick");
    }
  }, [navigation, settings.skipCategoryScreen]);

  const tripLedgerEmpty = tripExpenseCount === 0;
  // Only gate on the first session fetch; later isFetching (pull-to-refresh) must keep empty visible.
  const awaitingTripFetch = tripLedgerEmpty && !loadedOnce;
  // An empty Trip offers "Add expense" in the page itself. The round button
  // would sit on top of it, so it joins with the first Expense.
  const emptyStateOffersAdd =
    tripLedgerEmpty && !awaitingTripFetch && !showGoalQuestion;

  useEffect(() => {
    const asyncLoading = async () => {
      // if expenses not empty, return
      if (!loadedOnce && !expensesCtx.expenses?.length) {
        await getExpenses(true, true, true);
        setLoadedOnce(true);
      }
    };
    asyncLoading();
  }, [
    expensesCtx.expenses?.length,
    getExpenses,
    loadedOnce,
    netCtx.isConnected,
    netCtx.strongConnection,
  ]);

  useEffect(() => {
    async function setTravellers() {
      if (netCtx.isConnected && netCtx.strongConnection) {
        if (tripCtx.travellers && tripCtx.travellers?.length > 1) return;
        try {
          await tripCtx.fetchAndSetTravellers(tripCtx.tripid);
        } catch (error) {}
      } else {
        await tripCtx.loadTravellersFromStorage();
      }
    }
    setTravellers();
  }, [tripCtx.tripid, netCtx.isConnected, netCtx.strongConnection]);

  useInterval(
    () => {
      setDateTimeString(toWeekdayDateLabel(DateTime.now()));
      if (isForeground()) {
        const asyncPolling = async () => {
          await getExpenses(false, true);
        };
        asyncPolling();
      }
    },
    DEBUG_POLLING_INTERVAL,
    true,
  );

  const items = useMemo(
    () => [
      { label: i18n.t("todayLabel"), value: RangeString.day },
      { label: i18n.t("weekLabel"), value: RangeString.week },
      { label: i18n.t("monthLabel"), value: RangeString.month },
      { label: i18n.t("yearLabel"), value: RangeString.year },
      { label: i18n.t("totalLabel"), value: RangeString.total },
    ],
    [],
  );

  function errorHandler() {
    setError(null);
  }
  const today = DateTime.now().get("day");

  const getRecentExpenses = useMemo(
    () => expensesCtx.getRecentExpenses(PeriodValue),
    [expensesCtx.expenses?.length, PeriodValue, today],
  );
  const recentExpenses = getRecentExpenses;
  const showSideColumn = layout.hasSideColumn && recentExpenses?.length > 0;
  // The breakdown beside the list starts on the line of the period switch,
  // so that the two switches and the cards below them stand side by side.
  const [periodRowTop, setPeriodRowTop] = useState<number | null>(null);
  const sideColumnTop =
    periodRowTop ?? periodRowOffset(tripPeriodLayoutTokens(layout));

  const getExpensesSum = useCallback(
    () =>
      recentExpenses.reduce((sum, expense) => {
        if (isNaN(Number(expense.calcAmount))) return sum;
        return sum + Number(expense.calcAmount);
      }, 0),
    [recentExpenses?.length],
  );
  // const expensesSum = useMemo(getExpensesSum, [getExpensesSum]);
  // const expensesSumString = formatExpenseWithCurrency(
  //   expensesSum,
  //   tripCtx.tripCurrency
  // );

  // Long lists draw plain rows, which cannot be selected.
  const canSelect =
    recentExpenses?.length > 0 && recentExpenses.length < MAX_EXPENSES_RENDER;
  useEffect(() => {
    if (!canSelect) setIsSelecting(false);
  }, [canSelect]);

  // Scrolls away with the list, so a long day keeps the whole screen.
  const listHeader = (
    <View
      testID="recent-expenses-list-header"
      style={{
        // free room under the fade of the pinned header
        paddingTop: PINNED_HEADER_FADE_HEIGHT,
        paddingHorizontal: layout.space(3),
        paddingBottom: layout.space(1),
        gap: layout.space(2),
      }}
    >
      <ExpensesSummary expenses={recentExpenses} periodName={PeriodValue} />
      <TrialStep navigation={navigation} />
      {showNamingBanner && (
        <NamingBanner onNameIt={handleNameIt} onLater={handleNamingLater} />
      )}
    </View>
  );

  const ExpensesOutputJSX = (
    <MemoizedExpensesOutput
      expenses={recentExpenses}
      fallbackText={emptyText}
      emptyCtaLabel={tripLedgerEmpty ? i18n.t("addExp") : undefined}
      onEmptyCtaPress={tripLedgerEmpty ? handleEmptyCtaPress : undefined}
      awaitingTripFetch={awaitingTripFetch}
      refreshing={refreshing}
      header={listHeader}
      isSelecting={isSelecting}
      onSelectingChange={setIsSelecting}
      refreshControl={
        <RefreshControl
          refreshing={refreshing || isFetching}
          tintColor={Colors.brand2}
          colors={[Colors.brand2]}
          onRefresh={async () => {
            await onRefresh();
          }}
        />
      }
    />
  );
  if (error && !isFetching) {
    return <ErrorOverlay message={error} onConfirm={errorHandler} />;
  }
  return (
    <TabPage
      layout={layout}
      testID="recent-expenses-page"
      style={showSideColumn && styles.twoColumns}
    >
      <View
        testID="recent-expenses-list-column"
        style={[
          styles.listColumn,
          // alone on the page, the list stays as wide as content gets
          !showSideColumn && { maxWidth: layout.contentMaxWidth },
        ]}
      >
        <TripPeriodChrome
          tripLabel={tripHeaderName(tripCtx)}
          metaLabel={dateTimeString}
          statusLabel={offlineString}
          statusTone={isOffline ? "warning" : "neutral"}
          syncSlot={
            <MiniSyncIndicator
              isVisible={expensesCtx.isSyncing}
              size={scaled(14)}
            />
          }
          headerAction={
            canSelect && !showGoalQuestion ? (
              <RoundIconButton
                testID="select-expenses-button"
                icon={isSelecting ? "close" : "checkmark-circle-outline"}
                accessibilityLabel={i18n.t(
                  isSelecting ? "done" : "selectExpenses",
                )}
                active={isSelecting}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsSelecting((selecting) => !selecting);
                }}
              />
            ) : undefined
          }
          periodValue={PeriodValue}
          periodItems={items}
          onPeriodValueChange={(value) => {
            setIsSelecting(false);
            userCtx.setPeriodString(value);
          }}
          onPeriodRowLayout={showSideColumn ? setPeriodRowTop : undefined}
        />
        {showGoalQuestion ? (
          <FirstDayGoal
            onAnswer={(goal) => {
              setIsGoalAsked(true);
              if (goal) openPaywall(navigation, "first_day");
            }}
          />
        ) : (
          ExpensesOutputJSX
        )}
      </View>

      {showSideColumn && (
        <View testID="recent-expenses-side-column" style={styles.sideColumn}>
          <MemoizedExpensesOverview
            navigation={navigation}
            expenses={recentExpenses}
            periodName={PeriodValue}
            view="breakdown"
            topSpace={sideColumnTop}
          />
        </View>
      )}
      {!layout.isDesktop && !isSelecting && !emptyStateOffersAdd && (
        <AddExpenseButton navigation={navigation} />
      )}
    </TabPage>
  );
}

export default RecentExpenses;
export const MemoizedRecentExpenses = memo(RecentExpenses);
RecentExpenses.propTypes = {
  navigation: PropTypes.object,
};

const styles = StyleSheet.create({
  twoColumns: {
    flexDirection: "row",
    gap: 24,
  },
  listColumn: {
    flex: 1,
  },
  sideColumn: {
    width: 400,
  },
});
