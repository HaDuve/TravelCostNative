import { StyleSheet, View, Text } from "react-native";
import React, { useContext, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { GlobalStyles } from "../../constants/styles";
import { Colors, Radius, scaled, Type } from "../../constants/theme";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import * as Progress from "react-native-progress";
import { TripContext } from "../../store/trip-context";
import { travellerUserNames } from "../../util/normalize-travellers";

import { i18n } from "../../i18n/i18n";

import PropTypes from "prop-types";
import { Pressable } from "react-native";
import Toast from "react-native-toast-message";
import * as Haptics from "expo-haptics";
import { UserContext } from "../../store/user-context";
import { SettingsContext } from "../../store/settings-context";
import {
  ExpenseData,
  getExpensesSumPeriod,
} from "../../util/expense";
import { sumByTraveller } from "../../util/expenseTotals";
import { ExpensesContext, RangeString } from "../../store/expenses-context";
import { formatExpenseWithCurrency } from "../../util/string";
import { CurrencyTicker } from "../UI/AnimatedNumber";
import {
  calculateDailyAverage,
  getBudgetColor,
  resolvePeriodStartDate,
} from "../../util/budget";
import { getPeriodBudget, periodProgressApplies } from "../../util/budget-free";
import BudgetOverviewModal from "./BudgetOverviewModal";

const HEADING_KEYS: Record<string, string> = {
  day: "spentToday",
  week: "spentThisWeek",
  month: "spentThisMonth",
  year: "spentThisYear",
  total: "spentInTotal",
};

/** Text and tint of the state badge for each budget color. */
const STATUS_TONES = {
  within: {
    labelKey: "trafficLightUnderBudget",
    text: Colors.positive,
    background: Colors.positiveTint,
  },
  over: {
    labelKey: "trafficLightOverBudgetAndAverage",
    text: Colors.warningText,
    background: Colors.warningTint,
  },
  overOnAverage: {
    labelKey: "trafficLightOverBudgetAndAverage",
    text: Colors.negativeText,
    background: Colors.negativeTint,
  },
};

/**
 * The budget card that leads Expenses and Overview: what was spent in the
 * period, how much of the period's budget that is and what is left. A tap
 * opens the budget of each Nomad.
 */
const ExpensesSummary = ({
  expenses,
  periodName: selectorPeriodName,
  isPickedPeriod = false,
  style = {},
}) => {
  // the total view lists years, so a picked one has a year's budget
  const periodName =
    isPickedPeriod && selectorPeriodName === "total"
      ? "year"
      : selectorPeriodName;
  const tripCtx = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const expCtx = useContext(ExpensesContext);
  const { settings } = useContext(SettingsContext);
  const hideSpecial = settings.hideSpecialExpenses;
  const [isOverviewVisible, setIsOverviewVisible] = useState(false);

  const safeExpenses = Array.isArray(expenses) ? expenses : [];
  const travellerNames = travellerUserNames(tripCtx.travellers ?? []);
  const tripCurrency = tripCtx.tripCurrency || userCtx.lastCurrency || "";
  const isOfflineMissingTrip =
    !tripCtx.tripid && travellerNames.length === 0 && !tripCurrency;

  if (!periodName) return <></>;

  if (isOfflineMissingTrip) {
    return (
      <View style={style}>
        <Text style={styles.offlineText}>
          {i18n.t("offline")}: {i18n.t("noDataAvailable")}
        </Text>
      </View>
    );
  }

  const showProgress = periodProgressApplies(
    {
      dailyBudget: tripCtx.dailyBudget,
      totalBudget: tripCtx.totalBudget,
    },
    periodName
  );

  const expensesSum = getExpensesSumPeriod(safeExpenses, hideSpecial);

  if (isNaN(Number(expensesSum))) {
    return <></>;
  }

  const budgetNumber = getPeriodBudget(tripCtx, periodName);
  let infinityString = "";
  let periodExpenses: ExpenseData[] = [];
  const expenseSumNum = Number(expensesSum);

  switch (isPickedPeriod ? "picked" : periodName) {
    case "picked":
      periodExpenses = safeExpenses;
      break;
    case "day":
      periodExpenses = expCtx.getRecentExpenses(RangeString.day) || [];
      break;
    case "week":
      periodExpenses = expCtx.getRecentExpenses(RangeString.week) || [];
      break;
    case "month":
      periodExpenses = expCtx.getRecentExpenses(RangeString.month) || [];
      break;
    case "year":
      periodExpenses = expCtx.getRecentExpenses(RangeString.year) || [];
      break;
    case "total":
      periodExpenses = expCtx.expenses || [];
      break;
    default:
      break;
  }
  const travellerSplitExpenseSums = travellerNames.map((travellerName) => {
    return sumByTraveller(
      periodExpenses,
      travellerName || "",
      periodName === "total",
    );
  });

  if (!budgetNumber) infinityString = "∞";
  let budgetProgress =
    budgetNumber > 0 ? (expenseSumNum / budgetNumber) * 1 : 0;

  const today = new Date();
  const periodStart =
    resolvePeriodStartDate(
      tripCtx.startDate,
      (expCtx.expenses || []).map((e) => {
        const d = e.date;
        if (d instanceof Date) return d;
        if (typeof d === "string") return d;
        if (d && typeof (d as { toJSDate?: () => Date }).toJSDate === "function") {
          return (d as { toJSDate: () => Date }).toJSDate();
        }
        return undefined;
      })
    ) ?? tripCtx.startDate;
  const averageDailySpending =
    settings.trafficLightBudgetColors && periodStart
      ? calculateDailyAverage(
          periodName as "day" | "week" | "month" | "year" | "total",
          today,
          expCtx.expenses || [],
          {
            startDate: periodStart,
          },
          hideSpecial,
        )
      : 0;

  const dailyBudget = Number(tripCtx.dailyBudget) || 0;
  const budgetColor = showProgress
    ? getBudgetColor(
        expenseSumNum,
        budgetNumber,
        averageDailySpending,
        dailyBudget,
        settings.trafficLightBudgetColors,
      )
    : GlobalStyles.colors.primary500;

  const unfilledColor = GlobalStyles.colors.gray300;
  const isOver = showProgress && expenseSumNum > budgetNumber;
  const status = !isOver
    ? STATUS_TONES.within
    : budgetColor === GlobalStyles.colors.accent500
      ? STATUS_TONES.over
      : STATUS_TONES.overOnAverage;
  const difference = formatExpenseWithCurrency(
    Math.abs(budgetNumber - expenseSumNum),
    tripCurrency,
  );
  const heading = i18n.t(
    isPickedPeriod
      ? "spentInPeriod"
      : (HEADING_KEYS[periodName] ?? "spentInPeriod"),
  );

  budgetProgress = Math.min(budgetProgress, 1);
  if (showProgress && Number.isNaN(budgetProgress)) {
    return <></>;
  }
  const valid = tripCtx.tripid && travellerNames.length > 0;
  const closeOverview = () => setIsOverviewVisible(false);

  const pressBudgetHandler = () => {
    if (!showProgress) return;
    if (isOverviewVisible) {
      closeOverview();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (infinityString) {
      Toast.show({
        type: "error",
        text1: i18n.t("noTotalBudget"),
        text2: i18n.t("infinityLeftToSpend"),
      });
      return;
    }
    if (!valid) {
      return;
    }
    setIsOverviewVisible(true);
  };

  return (
    <>
    {showProgress && (
      <BudgetOverviewModal
        isVisible={isOverviewVisible}
        onClose={closeOverview}
        travellerList={travellerNames}
        travellerBudgets={
          travellerNames.length > 0 ? budgetNumber / travellerNames.length : 0
        }
        travellerSplitExpenseSums={travellerSplitExpenseSums}
        currency={tripCurrency}
        periodName={periodName}
        trafficLightActive={settings.trafficLightBudgetColors}
        currentBudgetColor={budgetColor}
        averageDailySpending={averageDailySpending}
        dailyBudget={dailyBudget}
        expenseSumNum={expenseSumNum}
        budgetNumber={budgetNumber}
      />
    )}
    <Pressable
      testID="expenses-summary-pressable"
      accessibilityRole={showProgress ? "button" : undefined}
      onPress={() => pressBudgetHandler()}
      style={({ pressed }) => [
        shadowRegressionStyles.expensesSummaryContainer,
        styles.card,
        style,
        pressed && showProgress && styles.pressed,
      ]}
    >
      <View style={styles.headingRow}>
        {/* two lines: "Diesen Monat ausgegeben" does not fit beside the status */}
        <Text
          testID="expenses-summary-heading"
          style={styles.heading}
          numberOfLines={2}
        >
          {heading}
        </Text>
        {showProgress && (
          <View
            testID="expenses-summary-status"
            style={[styles.status, { backgroundColor: status.background }]}
          >
            <View style={[styles.statusDot, { backgroundColor: budgetColor }]} />
            <Text
              style={[styles.statusText, { color: status.text }]}
              numberOfLines={1}
            >
              {i18n.t(status.labelKey)}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={scaled(12)}
              color={status.text}
            />
          </View>
        )}
      </View>
      <View style={styles.sumTextContainer}>
        <CurrencyTicker
          value={expenseSumNum}
          currency={tripCurrency}
          fontSize={Type.display.fontSize}
          align="left"
          minorScale={0.6}
          style={styles.sum}
          disableAnimation={settings.disableNumberAnimations}
        />
      </View>
      {showProgress && (
        <>
          <View style={styles.progress}>
            <Progress.Bar
              testID="expenses-summary-progress"
              color={budgetColor}
              unfilledColor={unfilledColor}
              borderWidth={0}
              borderRadius={Radius.pill}
              progress={isOver ? 1 : budgetProgress}
              height={scaled(8)}
              // width={null} lets the bar fill the card at any width
              width={null}
            />
            {isOver && expenseSumNum > 0 && (
              // where the budget ends: what is right of it is over budget
              <View
                testID="expenses-summary-budget-mark"
                style={[
                  styles.budgetMark,
                  { left: `${(budgetNumber / expenseSumNum) * 100}%` },
                ]}
              />
            )}
          </View>
          <View style={styles.footerRow}>
            <Text
              testID="expenses-summary-left"
              style={[styles.footerStrong, isOver && { color: status.text }]}
              numberOfLines={1}
            >
              {i18n.t(isOver ? "budgetOver" : "budgetLeft", {
                amount: difference,
              })}
            </Text>
            <Text style={styles.footerText} numberOfLines={1}>
              {i18n.t("budgetOf", {
                amount: formatExpenseWithCurrency(budgetNumber, tripCurrency),
              })}
            </Text>
          </View>
        </>
      )}
    </Pressable>
    </>
  );
};

export default ExpensesSummary;

ExpensesSummary.propTypes = {
  expenses: PropTypes.array.isRequired,
  periodName: PropTypes.string.isRequired,
  /** The expenses are of an earlier day, week, month or year picked on the Overview. */
  isPickedPeriod: PropTypes.bool,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
};

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
  },
  pressed: {
    opacity: 0.85,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: scaled(24),
  },
  heading: {
    ...Type.overline,
    flexShrink: 1,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    ...Type.captionStrong,
  },
  sumTextContainer: {
    alignSelf: "stretch",
    marginTop: 6,
  },
  sum: {
    color: Colors.ink,
  },
  progress: {
    alignSelf: "stretch",
    marginTop: 14,
    justifyContent: "center",
  },
  budgetMark: {
    position: "absolute",
    top: -3,
    bottom: -3,
    width: 5,
    marginLeft: -2.5,
    borderRadius: 3,
    backgroundColor: Colors.ink,
    borderWidth: 1,
    borderColor: Colors.surface,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 10,
  },
  footerStrong: {
    ...Type.subheadStrong,
    ...Type.numeric,
    flexShrink: 1,
  },
  footerText: {
    ...Type.subhead,
    ...Type.numeric,
    color: Colors.ink2,
    flexShrink: 0,
  },
  offlineText: {
    ...Type.subhead,
    color: Colors.ink2,
    textAlign: "center",
  },
});
