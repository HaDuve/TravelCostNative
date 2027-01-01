import { StyleSheet, Text, View } from "react-native";
import React, { useCallback, useContext, useRef, useState } from "react";
import ExpenseCategories from "./ExpenseStatistics/ExpenseCategories";
import ExpenseGraph from "./ExpenseStatistics/ExpenseGraph";
import { Colors, Type } from "../../constants/theme";
import * as Haptics from "expo-haptics";
import { i18n } from "../../i18n/i18n";

import { UserContext } from "../../store/user-context";
import PropTypes from "prop-types";
import ExpenseCountries from "./ExpenseStatistics/ExpenseCountries";
import ExpenseTravellers from "./ExpenseStatistics/ExpenseTravellers";
import ExpenseCurrencies from "./ExpenseStatistics/ExpenseCurrencies";
import { TripContext } from "../../store/trip-context";
import { useLayoutProfile } from "../../store/layout-context";
import type { ExpenseData } from "../../util/expense";
import { isSamePeriodStart } from "../../util/period-cards";
import { useSwipe } from "../Hooks/useSwipe";
import SegmentedControl from "../UI/SegmentedControl";

/** The four ways to split the spending, in the order of the switch. */
const BREAKDOWNS = [
  ExpenseCategories,
  ExpenseTravellers,
  ExpenseCountries,
  ExpenseCurrencies,
];

const PIE_CHART_TYPE_COUNT = BREAKDOWNS.length;

const ExpensesOverview = ({
  navigation,
  expenses,
  periodName,
  refreshControl = undefined,
  view = null as "graph" | "breakdown" | null,
  periodLabel = "",
  selectedPeriodStart = null as Date | null,
  onSelectPeriod = undefined as ((start: Date) => void) | undefined,
  header = undefined as React.ReactNode,
  topSpace = 0,
}) => {
  const tripCtx = useContext(TripContext);
  const layout = useLayoutProfile();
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

  // the breakdown adds each row's own sum to the name of the period
  const breakdownPeriodName = periodLabel || periodName;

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

  const breakdownHeader = (
    <View
      testID="breakdown-header"
      style={[styles.breakdownHeader, { paddingTop: topSpace }]}
    >
      {header}
      <View style={{ paddingHorizontal: layout.space(3), gap: 6 }}>
        {!!periodLabel && (
          <Text testID="breakdown-period" style={styles.periodText}>
            {periodLabel}
          </Text>
        )}
        <SegmentedControl
          testID="breakdown-switch"
          // "Währungen" needs more room than "Länder".
          width="content"
          options={pieChartTitles.map((label, index) => ({
            value: String(index),
            label,
            testID: `breakdown-switch-${index}`,
          }))}
          value={String(toggleGraphEnum)}
          onChange={(value) => setToggleGraphEnum(Number(value))}
        />
      </View>
    </View>
  );

  const Breakdown = BREAKDOWNS[toggleGraphEnum];

  return (
    <View
      onTouchStart={isGraphNotPie ? undefined : onTouchStart}
      onTouchEnd={isGraphNotPie ? undefined : onTouchEnd}
      style={styles.container}
    >
      {isGraphNotPie ? (
        <ExpenseGraph
          navigation={navigation}
          periodName={periodName}
          tripCtx={tripCtx}
          longerPeriodNum={longerPeriodNum}
          startingPoint={startingPoint}
          refreshControl={refreshControl}
          selectedPeriodStart={selectedPeriodStart}
          onSelectPeriod={onSelectPeriod}
          header={header}
          topSpace={topSpace}
          title={titleString}
        />
      ) : (
        <Breakdown
          expenses={expenses}
          periodName={breakdownPeriodName}
          navigation={navigation}
          refreshControl={refreshControl}
          header={breakdownHeader}
        />
      )}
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
    prevProps.header === nextProps.header &&
    prevProps.topSpace === nextProps.topSpace &&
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
  /** Scrolls with the content, above it: the budget card. */
  header: PropTypes.node,
  /** Free room that leads what scrolls, below a pinned header. */
  topSpace: PropTypes.number,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  breakdownHeader: {
    gap: 12,
    paddingBottom: 12,
  },
  periodText: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    paddingHorizontal: 4,
  },
});
