import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Alert,
  useWindowDimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";

import { GlobalStyles } from "../../constants/styles";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import * as Progress from "react-native-progress";
import React, { useCallback, useContext, useEffect, useState } from "react";
import { TripContext } from "../../store/trip-context";
import {
  formatExpenseWithCurrency,
  truncateString,
} from "../../util/string";
import { fetchTripName, getTravellers } from "../../util/http";
import type { Traveller } from "../../util/traveler";
import { normalizeTravellers } from "../../util/normalize-travellers";
import { FittingCurrencyAmount, FittingCurrencyAmountPair } from "../UI/FittingCurrencyAmount";

import { i18n } from "../../i18n/i18n";

import { ExpensesContext } from "../../store/expenses-context";
import PropTypes from "prop-types";
import { NetworkContext } from "../../store/network-context";
import { SettingsContext } from "../../store/settings-context";
import { MAX_JS_NUMBER } from "../../confAppConstants";
import {
  ExpenseData,
  getAllExpensesData,
  getExpensesSum,
} from "../../util/expense";
import LoadingBarOverlay from "../UI/LoadingBarOverlay";
import { daysBetween } from "../../util/date";
import {
  getMMKVObject,
  MMKV_KEY_PATTERNS,
  setMMKVObject,
} from "../../store/mmkv";
import safeLogError from "../../util/error";
import { getTripData } from "../../util/trip";
import { constantScale, dynamicScale } from "../../util/scalingUtil";
import { Platform } from "react-native";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import {
  computeDynamicDailyBudget,
  getDailyBudgetUsage,
} from "../../util/budget";
import { hasDailyBudget, hasTotalBudget } from "../../util/budget-free";
import { isImplicitDefaultTrip } from "../../util/implicit-default-trip";

export type TripHistoryItemType = {
  tripid: string;
  tripName: string;
  totalBudget: string;
  dailyBudget: string;
  tripCurrency: string;
  isDynamicDailyBudget: boolean;
  isImplicitDefault?: boolean;
  startDate: string;
  endDate: string;
  travellers: Traveller[];
  sumOfExpenses: number;
  progress: number;
  days: number;
  expenseCount?: number;
};

/**
 * Share of the budget used, for the card's bar and color; above 1 is over
 * budget. Without a total budget, average daily spend against the daily budget.
 */
function getBudgetUsage(
  trip: {
    totalBudget?: string;
    dailyBudget?: string;
    startDate?: string;
    endDate?: string;
  },
  expenses: ExpenseData[],
  sumOfExpenses: number,
  hideSpecial: boolean
): number {
  if (!hasTotalBudget(trip) && hasDailyBudget(trip)) {
    return getDailyBudgetUsage({
      expenses,
      dailyBudget: Number(trip.dailyBudget),
      startDate: trip.startDate,
      endDate: trip.endDate,
      now: new Date(),
      hideSpecial,
    });
  }
  const usage = sumOfExpenses / Number(trip.totalBudget);
  return isNaN(usage) ? 1 : Math.min(usage, 1);
}

function TripHistoryItem({ tripid, trips }) {
  const navigation = useNavigation();
  const tripCtx = useContext(TripContext);
  const expenseCtx = useContext(ExpensesContext);
  const contextTrip = tripCtx.tripid == tripid;
  const netCtx = useContext(NetworkContext);
  const hideSpecial = useContext(SettingsContext).settings.hideSpecialExpenses;
  // list of objects containing the userName key
  const [travellers, setTravellers] = useState<Traveller[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [tripName, setTripName] = useState("");
  const [totalBudget, setTotalBudget] = useState("");
  const [dailyBudget, setDailyBudget] = useState("");
  const [tripCurrency, setTripCurrency] = useState("");
  const [sumOfExpenses, setSumOfExpenses] = useState(0);
  const [progress, setProgress] = useState(0);
  const [allLoaded, setAllLoaded] = useState(false);
  const [isDynamicDailyBudget, setIsDynamicDailyBudget] = useState(false);
  const [isImplicitDefault, setIsImplicitDefault] = useState(false);
  const [expenseCount, setExpenseCount] = useState(0);
  const [days, setDays] = useState(0);

  const storeTripHistoryItem = useCallback(
    (tripid: string) => {
      if (!tripid) return;
      const trip: TripHistoryItemType = {
        tripid: tripid,
        tripName: tripName,
        totalBudget: totalBudget,
        dailyBudget: dailyBudget,
        tripCurrency: tripCurrency,
        isDynamicDailyBudget: isDynamicDailyBudget,
        isImplicitDefault: isImplicitDefault,
        startDate: tripCtx.startDate,
        endDate: tripCtx.endDate,
        travellers: travellers,
        sumOfExpenses: sumOfExpenses,
        progress: progress,
        days: days,
        expenseCount: expenseCount,
      };
      setMMKVObject(MMKV_KEY_PATTERNS.TRIP_HISTORY_ITEM(tripid), trip);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      dailyBudget,
      days,
      expenseCount,
      isDynamicDailyBudget,
      isImplicitDefault,
      progress,
      sumOfExpenses,
      totalBudget,
      travellers.length,
      tripCtx.endDate,
      tripCtx.startDate,
      tripCurrency,
      tripName,
    ]
  );

  function loadTripHistoryItem(tripid: string) {
    const trip: TripHistoryItemType = getMMKVObject(
      MMKV_KEY_PATTERNS.TRIP_HISTORY_ITEM(tripid)
    );
    if (trip) {
      setTripName(trip.tripName);
      setTotalBudget(trip.totalBudget);
      setDailyBudget(trip.dailyBudget);
      setTripCurrency(trip.tripCurrency);
      setIsDynamicDailyBudget(trip.isDynamicDailyBudget);
      setIsImplicitDefault(trip.isImplicitDefault === true);
      setSumOfExpenses(trip.sumOfExpenses);
      setProgress(trip.progress);
      setDays(trip.days);
      if (typeof trip.expenseCount === "number") {
        setExpenseCount(trip.expenseCount);
      }
      const roster = normalizeTravellers(trip.travellers);
      if (roster.length > 0) setTravellers(roster);
      setIsFetching(false);
    }
  }

  const handleContextTrip = useCallback(() => {
    const isDynamic = tripCtx.isDynamicDailyBudget;
    setIsDynamicDailyBudget(isDynamic);
    setIsImplicitDefault(tripCtx.isImplicitDefault === true);
    setTripName(tripCtx.tripName);
    setTotalBudget(tripCtx.totalBudget);

    setTripCurrency(tripCtx.tripCurrency);
    const _expenses = expenseCtx.expenses;
    const sumOfExpenses = _expenses.reduce((acc, expense: ExpenseData) => {
      if (isNaN(Number(expense.calcAmount))) return acc;
      return acc + Number(expense.calcAmount);
    }, 0);
    setExpenseCount(_expenses.length);
    setProgress(getBudgetUsage(tripCtx, _expenses, sumOfExpenses, hideSpecial));
    const days = daysBetween(
      new Date(tripCtx.endDate),
      new Date(tripCtx.startDate)
    );
    setDays(days);
    setSumOfExpenses(sumOfExpenses);
    const dynamicDailyBudget = computeDynamicDailyBudget({
      totalBudget: Number(tripCtx.totalBudget),
      tripTotalSpent: sumOfExpenses,
      endDate: new Date(tripCtx.endDate),
      now: new Date(),
    }).toFixed(2);
    setDailyBudget(isDynamic ? dynamicDailyBudget : tripCtx.dailyBudget);
    if (tripCtx.travellers.length > 0) setTravellers(tripCtx.travellers);

    setIsFetching(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    expenseCtx.expenses.length,
    hideSpecial,
    tripCtx.dailyBudget,
    tripCtx.endDate,
    tripCtx.isDynamicDailyBudget,
    tripCtx.isImplicitDefault,
    tripCtx.startDate,
    tripCtx.totalBudget,
    tripCtx.travellers,
    tripCtx.tripCurrency,
    tripCtx.tripName,
  ]);

  useEffect(() => {
    if (!days || !isDynamicDailyBudget) return;
    const calcDynamicBudget = computeDynamicDailyBudget({
      totalBudget: Number(totalBudget),
      tripTotalSpent: sumOfExpenses,
      endDate: new Date(tripCtx.endDate),
      now: new Date(),
    });
    setDailyBudget(calcDynamicBudget.toFixed(2));
    if (contextTrip) tripCtx.setdailyBudget(calcDynamicBudget.toFixed(2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sumOfExpenses,
    totalBudget,
    days,
    isDynamicDailyBudget,
    tripCtx.dailyBudget,
    tripCtx.tripid,
    tripid,
  ]);

  useEffect(() => {
    if (tripid != tripCtx.tripid) return;
    // calc expenses sum
    const _expenses = expenseCtx.expenses;
    const _expensesSum = _expenses.reduce(
      (sum: number, expense: ExpenseData) => {
        if (isNaN(Number(expense.calcAmount))) return sum;
        return sum + Number(expense.calcAmount);
      },
      0
    );
    setProgress(getBudgetUsage(tripCtx, _expenses, _expensesSum, hideSpecial));
    setSumOfExpenses(_expensesSum);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    expenseCtx.expenses.length,
    hideSpecial,
    tripCtx.dailyBudget,
    tripCtx.endDate,
    tripCtx.startDate,
    tripCtx.tripid,
    tripCtx.totalBudget,
    tripid,
  ]);

  useEffect(() => {
    if (!tripid) {
      safeLogError("no tripid");
      return;
    }

    // FUNCTION DEFINITIONS

    async function getTrip() {
      try {
        const trip = await getTripData(tripid);

        const _dailyBudget = trip.dailyBudget;
        const _totalBudget = trip.totalBudget ?? MAX_JS_NUMBER.toString();
        const _tripCurrency = trip.tripCurrency;
        const _expenses = await getAllExpensesData(tripid);
        const sumOfExpenses = getExpensesSum(_expenses);

        const isDynamic = trip.isDynamicDailyBudget;
        setIsDynamicDailyBudget(isDynamic);
        setIsImplicitDefault(isImplicitDefaultTrip(trip));
        setExpenseCount(_expenses?.length ?? 0);
        const startDate = trip.startDate;
        const endDate = trip.endDate;
        const days = daysBetween(new Date(endDate), new Date(startDate));
        setDays(days);

        setTotalBudget(_totalBudget);
        setDailyBudget(_dailyBudget);
        setTripCurrency(_tripCurrency);
        setSumOfExpenses(sumOfExpenses);
        setProgress(
          getBudgetUsage(
            { ...trip, totalBudget: _totalBudget },
            _expenses,
            sumOfExpenses,
            hideSpecial
          )
        );

        setIsFetching(false);
      } catch (error) {
        return;
      }
    }
    async function getTripTravellers() {
      try {
        const roster = await getTravellers(tripid);
        if (roster?.length > 0) setTravellers(roster);
      } catch (error) {
        return;
      }
    }
    async function getTripName() {
      try {
        const name = await fetchTripName(tripid);
        setTripName(name);
      } catch (error) {
        return;
      }
    }

    async function fetchAndSetTripData() {
      await getTripName();
      await getTrip();
      await getTripTravellers();
      setAllLoaded(true);
      setIsFetching(false);
    }

    // START OF EFFECT

    loadTripHistoryItem(tripid);
    if (contextTrip) handleContextTrip();
    if (allLoaded || contextTrip) {
      setIsFetching(false);
      return;
    }
    if (netCtx.isConnected) {
      try {
        fetchAndSetTripData();
      } catch (error) {
        safeLogError(error);
      }
    }
  }, [
    allLoaded,
    contextTrip,
    handleContextTrip,
    hideSpecial,
    netCtx.isConnected,
    tripid,
  ]);

  useEffect(() => {
    if (allLoaded) storeTripHistoryItem(tripid);
  }, [allLoaded, storeTripHistoryItem, tripid]);

  const noTotalBudget = !hasTotalBudget({ totalBudget });
  const dailyBudgetString = formatExpenseWithCurrency(
    Number(dailyBudget),
    tripCurrency
  );
  const sumOfExpensesString = formatExpenseWithCurrency(
    Number(sumOfExpenses),
    tripCurrency
  );

  const { fontScale } = useWindowDimensions();
  const megaLongText =
    dailyBudgetString?.length + sumOfExpensesString?.length > 22;
  const isScaledUp = fontScale > 1 || megaLongText;

  function tripPressHandler() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!netCtx.isConnected || !netCtx.strongConnection) {
      Alert.alert(i18n.t("noConnection"), i18n.t("checkConnectionError"));
      return;
    }
    trackEvent(VexoEvents.TRIP_LIST_ITEM_PRESSED, {
      tripId: tripid,
      isActiveTrip: contextTrip,
    });
    const rowIsImplicit =
      isImplicitDefault ||
      (contextTrip && tripCtx.isImplicitDefault === true);
    // useNavigation() is untyped in this screen tree
    (navigation as { navigate: (screen: string, params?: object) => void }).navigate(
      "ManageTrip",
      rowIsImplicit
        ? { tripId: tripid, trips: trips, mode: "promote" }
        : { tripId: tripid, trips: trips }
    );
  }

  const activeBorder = contextTrip
    ? { borderWidth: 2, borderColor: GlobalStyles.colors.primary400 }
    : {};

  const displayTripName = isImplicitDefault
    ? i18n.t("yourBudget")
    : tripName;
  const implicitSubtitle = isImplicitDefault
    ? i18n.t("implicitBudgetExpenseCount", { count: expenseCount })
    : null;

  const activeProgress = Math.min(progress, 1);
  const isOverBudget = noTotalBudget
    ? progress > 1
    : Number(sumOfExpenses) > Number(totalBudget);

  const amountTextStyle = [
    styles.amount,
    isOverBudget && { color: GlobalStyles.colors.errorGrayed },
  ];

  if (!tripid) return <Text>no id</Text>;
  if (isFetching || (tripid && !totalBudget)) {
    return (
      <Pressable
        onPress={tripPressHandler}
        style={({ pressed }) => pressed && GlobalStyles.pressedTripListItem}
      >
        <View
          testID={`trip-history-card-${tripid}`}
          style={[
            shadowRegressionStyles.tripHistoryCard,
            styles.tripItem,
            !contextTrip && styles.inactive,
            activeBorder,
          ]}
        >
          <View style={[styles.topRow]}>
            <View>
              <LoadingBarOverlay
                size="small"
                customText=" "
                containerStyle={{
                  backgroundColor: "transparent",
                  maxHeight: 0,
                  maxWidth: 0,
                }}
              ></LoadingBarOverlay>
              <Text style={styles.textBase}>
                {i18n.t("daily")}
                {": "}
              </Text>
            </View>
            <View style={styles.amountContainer}>
              <Text
                style={[
                  styles.amount,
                  isOverBudget && { color: GlobalStyles.colors.errorGrayed },
                ]}
              >
                {"0"}/{"0"}
              </Text>
              <Progress.Bar
                color={GlobalStyles.colors.errorGrayed}
                unfilledColor={GlobalStyles.colors.gray600}
                borderWidth={0}
                borderRadius={dynamicScale(8, false, 0.5)}
                progress={activeProgress}
                height={constantScale(12, 0.5)}
                width={dynamicScale(150, true, 1)}
              />
            </View>
          </View>
        </View>
      </Pressable>
    );
  }

  const dimensionChars = dynamicScale(25, false, 0.4);

  function renderTravellers({
    item,
  }: {
    item: { uid?: string; userName?: string };
  }) {
    if (!item?.userName) return <></>;
    const travellerKey = item.uid || item.userName;
    return (
      <View
        testID={`trip-traveller-${travellerKey}`}
        style={[
          shadowRegressionStyles.tripTravellerChip,
          styles.travellerCard,
        ]}
      >
        <View style={shadowRegressionStyles.tripTravellerAvatar}>
          <Text style={styles.avatarText}>
            {item.userName.charAt(0)}
          </Text>
        </View>
        <Text style={styles.travellerNameText} numberOfLines={1}>
          {truncateString(item.userName, 10)}
        </Text>
      </View>
    );
  }

  return (
    <Pressable
      onPress={tripPressHandler}
      style={({ pressed }) => pressed && GlobalStyles.pressedTripListItem}
    >
      <View
        testID={`trip-history-card-${tripid}`}
        style={[
          styles.tripItem,
          !contextTrip && styles.inactive,
          shadowRegressionStyles.tripHistoryCard,
          activeBorder,
        ]}
      >
        <View
          style={[styles.topRow, isScaledUp && { flexDirection: "column" }]}
        >
          <View>
            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.textBase,
                  styles.description,
                  isScaledUp && { textAlign: "center" },
                  styles.titleFlex,
                ]}
              >
                {truncateString(displayTripName, dimensionChars)}
              </Text>
              {contextTrip && (
                <View style={styles.activePill} testID="active-trip-pill">
                  <Text style={styles.activePillText}>
                    {i18n.t("activeTripLabel")}
                  </Text>
                </View>
              )}
            </View>
            {implicitSubtitle ? (
              <Text
                style={[
                  styles.implicitSubtitle,
                  isScaledUp && { textAlign: "center" },
                ]}
              >
                {implicitSubtitle}
              </Text>
            ) : null}
            <View
              style={[
                styles.dailyRow,
                isScaledUp && { justifyContent: "center" },
              ]}
            >
              <Text
                style={[styles.textBase, isScaledUp && { textAlign: "center" }]}
              >
                {i18n.t("daily") + (isDynamicDailyBudget ? "*" : "")}
                {": "}
              </Text>
              <FittingCurrencyAmount
                amount={Number(dailyBudget) || 0}
                currency={tripCurrency}
                locale={i18n.locale}
                style={[styles.textBase, isScaledUp && { textAlign: "center" }]}
                containerStyle={styles.dailyAmountFit}
              />
            </View>
          </View>
          <View style={styles.amountContainer}>
            <FittingCurrencyAmountPair
              spent={Number(sumOfExpenses) || 0}
              budget={Number(totalBudget) || 0}
              currency={tripCurrency}
              locale={i18n.locale}
              textStyle={amountTextStyle}
              rowStyle={styles.amountRow}
              noBudget={noTotalBudget}
            />
            <Progress.Bar
              color={
                isOverBudget
                  ? GlobalStyles.colors.errorGrayed
                  : GlobalStyles.colors.primary500
              }
              unfilledColor={GlobalStyles.colors.gray600}
              borderWidth={0}
              borderRadius={dynamicScale(8, false, 0.5)}
              progress={activeProgress}
              height={constantScale(12, 0.5)}
              width={dynamicScale(150, true, 1)}
            />
          </View>
        </View>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            width: "100%",
          }}
          testID="trip-travellers-wrap"
        >
          {travellers.map((item) => {
            const travellerKey = item.uid || item.userName;
            return (
              <React.Fragment key={`${travellerKey}-${tripid}`}>
                {renderTravellers({ item })}
              </React.Fragment>
            );
          })}
        </View>
      </View>
    </Pressable>
  );
}

export default TripHistoryItem;

TripHistoryItem.propTypes = {
  tripid: PropTypes.string,
  setRefreshing: PropTypes.func,
  trips: PropTypes.array,
};

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.75,
  },
  tripItem: {
    padding: dynamicScale(12),
    margin: dynamicScale(12),
    backgroundColor: GlobalStyles.colors.backgroundColorLight,
    borderRadius: dynamicScale(12, false, 0.5),
    // android styles
    ...Platform.select({
      android: {
        elevation: 0,
      },
    }),
  },
  inactive: {
    opacity: 0.7,
  },
  topRow: {
    marginVertical: dynamicScale(8, true),
    flexDirection: "row",
    justifyContent: "space-between",
  },
  textBase: {
    color: GlobalStyles.colors.textColor,
    fontSize: dynamicScale(14, false, 0.5),
    fontWeight: "300",
  },
  dailyRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    maxWidth: dynamicScale(150),
  },
  dailyAmountFit: {
    flexShrink: 1,
    maxWidth: dynamicScale(100),
  },
  description: {
    fontSize: dynamicScale(16, false, 0.5),
    marginBottom: dynamicScale(4, true),
    fontWeight: "300",
    fontStyle: "italic",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: dynamicScale(8),
    maxWidth: dynamicScale(150),
  },
  titleFlex: {
    flexShrink: 1,
    width: undefined,
    maxWidth: dynamicScale(110),
  },
  activePill: {
    backgroundColor: GlobalStyles.colors.primary50,
    paddingHorizontal: dynamicScale(8),
    paddingVertical: dynamicScale(2, true),
    borderRadius: 99,
  },
  activePillText: {
    fontSize: dynamicScale(11, false, 0.5),
    color: GlobalStyles.colors.primary700,
    fontWeight: "600",
  },
  implicitSubtitle: {
    fontSize: dynamicScale(12, false, 0.5),
    color: GlobalStyles.colors.textHidden,
    marginBottom: dynamicScale(4, true),
  },
  amountContainer: {
    paddingVertical: dynamicScale(4, true),
    justifyContent: "center",
    alignItems: "center",
    borderRadius: dynamicScale(4, false, 0.5),
    minWidth: dynamicScale(80),
    width: dynamicScale(150, true, 1),
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  amount: {
    fontSize: dynamicScale(12, false, 0.5),
    color: GlobalStyles.colors.primary500,
    fontWeight: "bold",
  },
  travellerCard: {
    flexDirection: "row",
    alignItems: "center",
    margin: dynamicScale(4),
    padding: dynamicScale(8, false, 0.5),
    borderRadius: dynamicScale(16, false, 0.5),
    maxWidth: "100%",
    backgroundColor: GlobalStyles.colors.backgroundColor,
    // android styles
    ...Platform.select({
      android: {
        elevation: 0,
        backgroundColor: GlobalStyles.colors.gray300,
      },
    }),
  },
  avatarText: {
    fontSize: dynamicScale(14, false, 0.5),
    fontWeight: "bold",
    color: GlobalStyles.colors.primary700,
  },
  travellerNameText: {
    fontSize: dynamicScale(14, false, 0.5),
    fontWeight: "300",
    color: GlobalStyles.colors.textColor,
  },
});
