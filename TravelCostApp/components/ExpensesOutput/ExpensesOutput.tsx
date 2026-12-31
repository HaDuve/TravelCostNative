import { StyleSheet, Text, View, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Colors, scaled, Type } from "../../constants/theme";
import ExpensesList from "./ExpensesList";
import FilteredExpensesList from "./FilteredExpensesList";
import React from "react-native";
import Animated, { SlideOutLeft } from "react-native-reanimated";
import LoadingOverlay from "../UI/LoadingOverlay";
import { useContext, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";

import { i18n } from "../../i18n/i18n";

import { EXPENSES_LOAD_TIMEOUT } from "../../confAppConstants";
import { memo } from "react";
import { TripContext } from "../../store/trip-context";
import ActionRow from "../UI/ActionRow";
import { useNavigation } from "@react-navigation/native";
import { ExpensesContext, RangeString } from "../../store/expenses-context";
import { UserContext } from "../../store/user-context";
import { toExpenseNavigationDtos } from "../../util/expense-navigation-dto";

function ExpensesOutput({
  expenses,
  fallbackText = undefined,
  refreshControl = undefined,
  refreshing = undefined,
  showSumForTravellerName = undefined,
  isFiltered = false,
  emptyCtaLabel = undefined,
  onEmptyCtaPress = undefined,
  awaitingTripFetch = false,
  header = undefined,
  isSelecting = undefined,
  onSelectingChange = undefined,
}) {
  const { tripName, tripid } = useContext(TripContext);
  const [showLoading, setShowLoading] = useState(true);
  const [fallback, setFallback] = useState(true);
  const navigation = useNavigation();
  const expCtx = useContext(ExpensesContext);
  const userCtx = useContext(UserContext);
  const periodName = userCtx.periodName;
  const periodNameIsToday = periodName == RangeString.day;
  const yesterdayExpenses = expCtx.getDailyExpenses(1);
  const shouldShowExtraButtons = !isFiltered && periodNameIsToday;
  const showYesterday =
    yesterdayExpenses && yesterdayExpenses.length > 0 && shouldShowExtraButtons;
  const tomorrowExpenses = expCtx.getDailyExpenses(-1);
  const showTomorrow =
    tomorrowExpenses && tomorrowExpenses.length > 0 && shouldShowExtraButtons;
  const tripReady = Boolean(tripid || tripName);
  useEffect(() => {
    setTimeout(() => {
      if (tripReady) setShowLoading(false);
    }, EXPENSES_LOAD_TIMEOUT);
  }, [tripReady]);

  useEffect(() => {
    if (tripReady && expenses.length > 1) setShowLoading(false);
  }, [tripReady, expenses.length]);

  const deferEmptyState = showLoading || awaitingTripFetch;

  const memoizedContent = useMemo(() => {
    if (expenses?.length > 0) {
      if (fallback) setFallback(false);
      if (isFiltered) {
        return <FilteredExpensesList expenses={expenses} />;
      }
      return (
        <ExpensesList
          expenses={expenses}
          showSumForTravellerName={showSumForTravellerName}
          isFiltered={isFiltered}
          refreshControl={refreshControl}
          refreshing={refreshing}
          header={header}
          isSelecting={isSelecting}
          onSelectingChange={onSelectingChange}
        />
      );
    }
    return (
      <Animated.View exiting={SlideOutLeft} style={styles.fallbackContainer}>
        <ScrollView
          style={styles.fallbackScrollView}
          contentContainerStyle={styles.fallbackScrollContent}
          refreshControl={refreshControl}
          showsVerticalScrollIndicator={false}
        >
          {header}
          <View style={styles.fallbackInnerContainer}>
            {deferEmptyState && <LoadingOverlay></LoadingOverlay>}
            {!deferEmptyState && (
              <>
                <View style={styles.emptyMark}>
                  <Ionicons
                    name="receipt-outline"
                    size={scaled(28)}
                    color={Colors.brand2}
                  />
                </View>
                <Text style={styles.infoText}>{fallbackText}</Text>
              </>
            )}
            {!deferEmptyState && emptyCtaLabel && onEmptyCtaPress && (
              <View testID="empty-expenses-cta" style={styles.emptyCta}>
                <ActionRow
                  tier="primary"
                  label={emptyCtaLabel}
                  icon="add"
                  showChevron={false}
                  onPress={onEmptyCtaPress}
                />
              </View>
            )}
            {showYesterday && (
              <View style={styles.emptyCta}>
                <ActionRow
                  tier="secondary"
                  label={`${i18n.t("showXResults1")} ${i18n.t("yesterday")}`}
                  icon="calendar-outline"
                  onPress={() => {
                    (navigation as any).navigate("FilteredExpenses", {
                      expenses: toExpenseNavigationDtos(yesterdayExpenses),
                      dayString: i18n.t("yesterday"),
                    });
                  }}
                />
              </View>
            )}
            {showTomorrow && (
              <View style={styles.emptyCta}>
                <ActionRow
                  tier="secondary"
                  label={`${i18n.t("showXResults1")} ${i18n.t("tomorrow")}`}
                  icon="calendar-outline"
                  onPress={() => {
                    (navigation as any).navigate("FilteredExpenses", {
                      expenses: toExpenseNavigationDtos(tomorrowExpenses),
                      dayString: i18n.t("tomorrow"),
                    });
                  }}
                />
              </View>
            )}
          </View>
        </ScrollView>
      </Animated.View>
    );
  }, [
    awaitingTripFetch,
    emptyCtaLabel,
    expenses,
    fallback,
    fallbackText,
    header,
    isFiltered,
    isSelecting,
    onSelectingChange,
    onEmptyCtaPress,
    refreshControl,
    refreshing,
    showLoading,
    showSumForTravellerName,
    showTomorrow,
    showYesterday,
    tomorrowExpenses,
    yesterdayExpenses,
    navigation,
  ]);

  return (
    <View style={styles.container} testID="expenses-output-container">
      {memoizedContent}
    </View>
  );
}

export default ExpensesOutput;

export const MemoizedExpensesOutput = memo(ExpensesOutput);

ExpensesOutput.propTypes = {
  expenses: PropTypes.array,
  fallbackText: PropTypes.string,
  refreshControl: PropTypes.object,
  refreshing: PropTypes.bool,
  showSumForTravellerName: PropTypes.string,
  isFiltered: PropTypes.bool,
  emptyCtaLabel: PropTypes.string,
  onEmptyCtaPress: PropTypes.func,
  awaitingTripFetch: PropTypes.bool,
  /** Shown above the list and above the empty state, scrolling with them. */
  header: PropTypes.node,
  isSelecting: PropTypes.bool,
  onSelectingChange: PropTypes.func,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  fallbackContainer: {
    flex: 1,
  },
  fallbackScrollView: {
    flex: 1,
  },
  fallbackScrollContent: {
    flexGrow: 1,
    justifyContent: "flex-start",
    paddingBottom: 112,
  },
  fallbackInnerContainer: {
    alignSelf: "center",
    alignItems: "center",
    width: "100%",
    maxWidth: 400,
    paddingHorizontal: 32,
    paddingTop: 40,
  },
  emptyMark: {
    width: scaled(64),
    height: scaled(64),
    borderRadius: scaled(32),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.tint,
    marginBottom: 16,
  },
  infoText: {
    ...Type.body,
    color: Colors.ink2,
    textAlign: "center",
    marginBottom: 20,
  },
  emptyCta: {
    alignSelf: "stretch",
  },
});
