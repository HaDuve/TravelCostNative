import { StyleSheet, Text, View } from "react-native";
import React, { useCallback, useContext, useRef, useState } from "react";
import ExpenseCategories from "./ExpenseStatistics/ExpenseCategories";
import ExpenseGraph from "./ExpenseStatistics/ExpenseGraph";
import { GlobalStyles } from "../../constants/styles";
import * as Haptics from "expo-haptics";
import { i18n } from "../../i18n/i18n";

import { UserContext } from "../../store/user-context";
import PropTypes from "prop-types";
import ExpenseCountries from "./ExpenseStatistics/ExpenseCountries";
import ExpenseTravellers from "./ExpenseStatistics/ExpenseTravellers";
import ExpenseCurrencies from "./ExpenseStatistics/ExpenseCurrencies";
import Animated, {
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOutDown,
  FadeOutLeft,
  FadeOutRight,
} from "react-native-reanimated";
import { TripContext } from "../../store/trip-context";
import { dynamicScale } from "../../util/scalingUtil";
import type { ExpenseData } from "../../util/expense";
import { isSamePeriodStart } from "../../util/period-cards";
import { useSwipe } from "../Hooks/useSwipe";
import IconButton from "../UI/IconButton";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";

const PIE_CHART_TYPE_COUNT = 4;

const ExpensesOverview = ({
  navigation,
  expenses,
  periodName,
  refreshControl = undefined,
  view = null as "graph" | "breakdown" | null,
  periodLabel = "",
  selectedPeriodStart = null as Date | null,
  onSelectPeriod = undefined as ((start: Date) => void) | undefined,
}) => {
  const tripCtx = useContext(TripContext);
  const pieChartTitles = [
    i18n.t("categories"),
    i18n.t("travellers"),
    i18n.t("countries"),
    i18n.t("currencies"),
  ];
  const realPeriodNumber = useRef(7);
  const [periodRangeNumber] = useState(realPeriodNumber.current);

  const userCtx = useContext(UserContext);
  const isGraphNotPie = view ? view === "graph" : userCtx.isShowingGraph;
  const [toggleGraphEnum, setToggleGraphEnum] = useState(0);
  const [longerPeriodNum] = useState(0);
  const [startingPoint] = useState(0);

  const contentsMaxIndex = PIE_CHART_TYPE_COUNT - 1;

  const nextPieChartType = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setToggleGraphEnum((current) =>
      current === contentsMaxIndex ? 0 : current + 1,
    );
  }, [contentsMaxIndex]);

  const previousPieChartType = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setToggleGraphEnum((current) =>
      current === 0 ? contentsMaxIndex : current - 1,
    );
  }, [contentsMaxIndex]);

  const { onTouchStart, onTouchEnd } = useSwipe(
    nextPieChartType,
    previousPieChartType,
    6,
  );

  // the breakdown adds each row's own sum after the dash
  const breakdownPeriodName = periodLabel ? `${periodLabel} -` : periodName;

  let titleString = "";
  switch (periodName) {
    case "total":
      titleString = i18n.t("overview");
      break;
    default:
      titleString = `${i18n.t("last")} ${periodRangeNumber + longerPeriodNum}${
        startingPoint != 0 ? `+${-startingPoint}` : ""
      } ${i18n.t(periodName + "s")}`;
      break;
  }

  const chartTitleHeader = isGraphNotPie ? (
    <View style={styles.chartTitleHeader}>
      <Animated.View
        style={styles.titleContainer}
        entering={FadeInUp}
        exiting={FadeOutDown}
      >
        <Text style={styles.titleText}>{titleString}</Text>
      </Animated.View>
    </View>
  ) : (
    <View style={styles.chartTitleHeader}>
      <Animated.View
        entering={FadeInLeft}
        exiting={FadeOutLeft}
        style={styles.chevronContainer}
      >
        <IconButton
          icon={"chevron-back-outline"}
          size={24}
          onPress={previousPieChartType}
          color={GlobalStyles.colors.primaryGrayed}
        />
      </Animated.View>
      <Animated.View entering={FadeInUp} exiting={FadeOutDown}>
        <Text style={styles.titleText}>{pieChartTitles[toggleGraphEnum]}</Text>
        {!!periodLabel && (
          <Text testID="breakdown-period" style={styles.periodText}>
            {periodLabel}
          </Text>
        )}
      </Animated.View>
      <Animated.View
        entering={FadeInRight}
        exiting={FadeOutRight}
        style={styles.chevronContainer}
      >
        <IconButton
          icon={"chevron-forward-outline"}
          size={24}
          onPress={nextPieChartType}
          color={GlobalStyles.colors.primaryGrayed}
        />
      </Animated.View>
    </View>
  );

  return (
    <View
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={styles.container}
    >
      {chartTitleHeader}
      <View style={styles.chartBody}>
        {isGraphNotPie && (
          <ExpenseGraph
            navigation={navigation}
            periodName={periodName}
            tripCtx={tripCtx}
            longerPeriodNum={longerPeriodNum}
            startingPoint={startingPoint}
            refreshControl={refreshControl}
            selectedPeriodStart={selectedPeriodStart}
            onSelectPeriod={onSelectPeriod}
          />
        )}
        {!isGraphNotPie && toggleGraphEnum == 0 && (
          <ExpenseCategories
            expenses={expenses}
            periodName={breakdownPeriodName}
            navigation={navigation}
            refreshControl={refreshControl}
          />
        )}
        {!isGraphNotPie && toggleGraphEnum == 1 && (
          <ExpenseTravellers
            expenses={expenses}
            periodName={breakdownPeriodName}
            navigation={navigation}
            refreshControl={refreshControl}
          />
        )}
        {!isGraphNotPie && toggleGraphEnum == 2 && (
          <ExpenseCountries
            expenses={expenses}
            periodName={breakdownPeriodName}
            navigation={navigation}
            refreshControl={refreshControl}
          />
        )}
        {!isGraphNotPie && toggleGraphEnum == 3 && (
          <ExpenseCurrencies
            expenses={expenses}
            periodName={breakdownPeriodName}
            navigation={navigation}
            refreshControl={refreshControl}
          />
        )}
      </View>
    </View>
  );
};

export default ExpensesOverview;

/** A sync replaces the array without changes in it; that must not redraw the charts. */
const haveSameContent = (prev?: ExpenseData[], next?: ExpenseData[]) =>
  prev === next ||
  (prev?.length === next?.length &&
    !!prev?.every((expense, index) => {
      const other = next[index];
      return (
        expense === other ||
        (expense.id === other.id &&
          expense.editedTimestamp === other.editedTimestamp &&
          expense.calcAmount === other.calcAmount &&
          expense.category === other.category)
      );
    }));

const areEqual = (prevProps, nextProps) => {
  return (
    haveSameContent(prevProps.expenses, nextProps.expenses) &&
    prevProps.periodName === nextProps.periodName &&
    prevProps.view === nextProps.view &&
    prevProps.periodLabel === nextProps.periodLabel &&
    prevProps.onSelectPeriod === nextProps.onSelectPeriod &&
    isSamePeriodStart(
      prevProps.selectedPeriodStart,
      nextProps.selectedPeriodStart,
    ) &&
    prevProps.dateTimeString === nextProps.dateTimeString
  );
};

export const MemoizedExpensesOverview = React.memo(ExpensesOverview, areEqual);

ExpensesOverview.propTypes = {
  expenses: PropTypes.array.isRequired,
  periodName: PropTypes.string.isRequired,
  navigation: PropTypes.object.isRequired,
  refreshControl: PropTypes.element,
  /** Pins one of the two views, for screens that show both. */
  view: PropTypes.oneOf(["graph", "breakdown"]),
  /** Name of the shown period, below the breakdown's title. */
  periodLabel: PropTypes.string,
  /** Card to highlight in the graph's list. */
  selectedPeriodStart: PropTypes.instanceOf(Date),
  /** Called with the first day of a pressed card. Without it, a card opens the period. */
  onSelectPeriod: PropTypes.func,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "visible",
  },
  chartTitleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    elevation: 10,
    backgroundColor: GlobalStyles.colors.backgroundColor,
    paddingTop: dynamicScale(4, true),
    paddingBottom: dynamicScale(4, true),
    ...shadowRegressionStyles.headerBarShadow,
  },
  chartBody: {
    flex: 1,
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  chevronContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  titleText: {
    minWidth: dynamicScale(200),
    maxWidth: dynamicScale(200),
    textAlign: "center",
    fontSize: dynamicScale(22, false, 0.5),
    fontWeight: "bold",
    fontStyle: "italic",
    color: GlobalStyles.colors.gray700,
    marginHorizontal: dynamicScale(6),
  },
  periodText: {
    textAlign: "center",
    fontSize: dynamicScale(14, false, 0.5),
    color: GlobalStyles.colors.gray700,
  },
});
