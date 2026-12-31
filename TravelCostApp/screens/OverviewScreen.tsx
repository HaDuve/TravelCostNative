import React, {
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";
import { ExpensesContext } from "../store/expenses-context";
import { UserContext } from "../store/user-context";
import { StyleSheet, View, RefreshControl } from "react-native";
import { Colors } from "../constants/theme";
import TripPeriodChrome from "../components/layout/TripPeriodChrome";
import ContentFrame from "../components/layout/ContentFrame";
import { MemoizedExpensesOverview } from "../components/ExpensesOutput/ExpensesOverview";
import ExpensesSummary from "../components/ExpensesOutput/ExpensesSummary";
import SegmentedControl from "../components/UI/SegmentedControl";

import { i18n } from "../i18n/i18n";

import { DateTime } from "luxon";
import { toWeekdayDateLabel } from "../util/dateTime";
import PropTypes from "prop-types";
import { NetworkContext } from "../store/network-context";
import { useInterval } from "../components/Hooks/useInterval";
import { DEBUG_POLLING_INTERVAL } from "../confAppConstants";
import { ExpenseData } from "../util/expense";
import * as Haptics from "expo-haptics";
import { SettingsContext } from "../store/settings-context";
import { TripContext } from "../store/trip-context";
import { useFocusEffect } from "@react-navigation/native";
import { showBanner } from "../components/UI/ToastComponent";
import { useLayoutProfile } from "../store/layout-context";
import { DESKTOP_CONTENT_MAX_WIDTH } from "../util/layout";
import { OnboardingFlags } from "../types/onboarding";
import { refreshWithToast } from "../util/refreshWithToast";
import { getOfflineQueue } from "../util/offline-queue";
import {
  currentPeriodStart,
  expensesOfPeriod,
  isSamePeriodStart,
  periodCardLabel,
} from "../util/period-cards";
import { AuthContext } from "../store/auth-context";
import { trackEvent } from "../util/vexo-tracking";
import { VexoEvents } from "../util/vexo-constants";

const OverviewScreen = ({ navigation }) => {
  const expensesCtx = useContext(ExpensesContext);
  const tripCtx = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const netCtx = useContext(NetworkContext);
  const { settings } = useContext(SettingsContext);
  const authCtx = useContext(AuthContext);
  const uid = authCtx.uid;
  const tripid = tripCtx.tripid;

  const [refreshing, setRefreshing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);

  const [dateTimeString, setDateTimeString] = useState(() =>
    toWeekdayDateLabel(DateTime.now()),
  );
  // strong connection state

  function showContent(showGraph: boolean) {
    if (showGraph === userCtx.isShowingGraph) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    userCtx.setIsShowingGraph(showGraph);
    trackEvent(VexoEvents.GRAPH_CHART_VIEW_TOGGLED, { showGraph });
  }
  const [offlineString, setOfflineString] = useState("");
  const PeriodValue = userCtx.periodName;

  // set in useEffect
  const showInternetSpeed = settings.showInternetSpeed;
  const lastConnectionSpeedInMbps = netCtx.lastConnectionSpeedInMbps ?? 0;
  const connectionSpeedString = showInternetSpeed
    ? lastConnectionSpeedInMbps?.toFixed(2) +
      ` ${i18n.t("megaBytePerSecond")}`
    : "";
  const isOnline = netCtx.isConnected && netCtx.strongConnection;
  const isOffline = !isOnline && !netCtx.isConnected;

  useFocusEffect(
    React.useCallback(() => {
      const onboardingFlags: OnboardingFlags = {
        freshlyCreated: userCtx.freshlyCreated,
      };
      showBanner(navigation, onboardingFlags);
    }, [navigation, userCtx.freshlyCreated]),
  );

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

  useInterval(
    React.useCallback(() => {
      setDateTimeString(toWeekdayDateLabel(DateTime.now()));
    }, []),
    DEBUG_POLLING_INTERVAL * 13,
    true,
  );

  const items = useMemo(
    () => [
      { label: i18n.t("todayLabel"), value: "day" },
      { label: i18n.t("weekLabel"), value: "week" },
      { label: i18n.t("monthLabel"), value: "month" },
      { label: i18n.t("yearLabel"), value: "year" },
      { label: i18n.t("totalLabel"), value: "total" },
    ],
    [],
  );

  const onRefresh = useCallback(async () => {
    // Track refresh
    trackEvent(VexoEvents.EXPENSES_REFRESHED);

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
        tripCtx,
      });
    } catch (error) {
      // Error handling is done in refreshWithToast
    }
  }, [expensesCtx, tripid, uid, tripCtx, setIsFetching, setRefreshing]);

  const recentExpenses: Array<ExpenseData> = useMemo(
    () => expensesCtx.getRecentExpenses(PeriodValue),
    [PeriodValue, expensesCtx.expenses, dateTimeString],
  );
  // const expensesSum = recentExpenses.reduce((sum, expense) => {
  //   if (isNaN(Number(expense.calcAmount))) return sum;
  //   return sum + Number(expense.calcAmount);
  // }, 0);
  // const expensesSumString = formatExpenseWithCurrency(
  //   expensesSum,
  //   tripCtx.tripCurrency
  // );
  const layout = useLayoutProfile();

  // Desktop shows the period list and the breakdown side by side: a pressed
  // card fills the right side. Without a pick it shows the running period.
  const [pickedPeriod, setPickedPeriod] = useState<{
    tripid: string;
    periodName: string;
    start: Date;
  } | null>(null);
  const pickedStart =
    layout.isDesktop &&
    pickedPeriod?.tripid === tripid &&
    pickedPeriod?.periodName === PeriodValue
      ? pickedPeriod.start
      : null;
  const shownStart = pickedStart ?? currentPeriodStart(PeriodValue);
  const pickPeriod = useCallback(
    (start: Date) => {
      setPickedPeriod((current) => {
        const isRunningPeriod = isSamePeriodStart(
          start,
          currentPeriodStart(PeriodValue),
        );
        // the total has no card of its own, so a second press goes back to it
        const isBackToTotal =
          PeriodValue === "total" &&
          current?.tripid === tripid &&
          current.periodName === PeriodValue &&
          isSamePeriodStart(start, current.start);
        return isRunningPeriod || isBackToTotal
          ? null
          : { tripid, periodName: PeriodValue, start };
      });
    },
    [PeriodValue, tripid],
  );
  const shownExpenses = useMemo(
    () =>
      pickedStart
        ? expensesOfPeriod(expensesCtx, PeriodValue, pickedStart)
        : recentExpenses,
    [PeriodValue, expensesCtx.expenses, pickedStart, recentExpenses],
  );
  // the selector must not say "Today" above another day's sum
  const pickedItems = useMemo(
    () =>
      items.map((item) =>
        item.value === "day" ? { ...item, label: i18n.t("day") } : item,
      ),
    [items],
  );
  // same rule as the sums on the cards
  const breakdownExpenses = useMemo(
    () =>
      settings.hideSpecialExpenses
        ? shownExpenses.filter((expense) => !expense.isSpecialExpense)
        : shownExpenses,
    [settings.hideSpecialExpenses, shownExpenses],
  );
  const refreshControl = (
    <RefreshControl
      refreshing={refreshing || isFetching}
      onRefresh={onRefresh}
      tintColor={Colors.brand2}
      colors={[Colors.brand2]}
    />
  );

  // The budget card scrolls with the content below it.
  const gutter = layout.space(3);
  const summary = useMemo(
    () => (
      <View style={{ paddingHorizontal: gutter }}>
        <ExpensesSummary
          expenses={shownExpenses}
          periodName={PeriodValue}
          isPickedPeriod={!!pickedStart}
        />
      </View>
    ),
    [PeriodValue, gutter, pickedStart, shownExpenses],
  );

  return (
    <View style={styles.container}>
      <ContentFrame
        layout={layout}
        style={[styles.contentFrame, layout.isDesktop && styles.desktopFrame]}
        testID="overview-content-frame"
      >
        <TripPeriodChrome
          tripLabel={tripCtx.tripName ?? ""}
          metaLabel={dateTimeString}
          statusLabel={offlineString}
          statusTone={isOffline ? "warning" : "neutral"}
          headerAction={
            // desktop shows both views at once
            layout.isDesktop ? undefined : (
              <SegmentedControl
                testID="overview-view-switch"
                width="hug"
                options={[
                  {
                    value: "graph",
                    icon: "stats-chart",
                    accessibilityLabel: i18n.t("overviewTrend"),
                    testID: "overview-view-graph",
                  },
                  {
                    value: "breakdown",
                    icon: "pie-chart",
                    accessibilityLabel: i18n.t("overviewBreakdown"),
                    testID: "overview-view-breakdown",
                  },
                ]}
                value={userCtx.isShowingGraph ? "graph" : "breakdown"}
                onChange={(value) => showContent(value === "graph")}
              />
            )
          }
          periodValue={PeriodValue}
          periodItems={pickedStart ? pickedItems : items}
          onPeriodValueChange={(value) => {
            trackEvent(VexoEvents.PERIOD_SELECTOR_CHANGED, { period: value });
            userCtx.setPeriodString(value);
          }}
        />

        {layout.isDesktop ? (
          <View testID="overview-desktop-columns" style={styles.columns}>
            <View style={styles.column}>
              <MemoizedExpensesOverview
                navigation={navigation}
                expenses={recentExpenses}
                periodName={PeriodValue}
                refreshControl={refreshControl}
                view="graph"
                selectedPeriodStart={shownStart}
                onSelectPeriod={pickPeriod}
              />
            </View>
            <View style={styles.column}>
              <MemoizedExpensesOverview
                navigation={navigation}
                expenses={breakdownExpenses}
                periodName={PeriodValue}
                refreshControl={refreshControl}
                view="breakdown"
                header={summary}
                periodLabel={
                  shownStart
                    ? periodCardLabel(PeriodValue, shownStart)
                    : i18n.t("totalLabel")
                }
              />
            </View>
          </View>
        ) : (
          <View style={styles.body}>
            <MemoizedExpensesOverview
              navigation={navigation}
              expenses={recentExpenses}
              periodName={PeriodValue}
              refreshControl={refreshControl}
              header={summary}
            />
          </View>
        )}
      </ContentFrame>
    </View>
  );
};

export default OverviewScreen;

OverviewScreen.propTypes = {
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  contentFrame: {
    flex: 1,
    paddingHorizontal: 0,
  },
  desktopFrame: {
    maxWidth: DESKTOP_CONTENT_MAX_WIDTH,
    paddingHorizontal: 24,
  },
  body: {
    flex: 1,
  },
  columns: {
    flex: 1,
    flexDirection: "row",
    gap: 24,
  },
  column: {
    flex: 1,
  },
});
