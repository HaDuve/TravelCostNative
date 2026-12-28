import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import * as Progress from "react-native-progress";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { formatExpenseWithCurrency } from "../../util/string";
import { constantScale, dynamicScale } from "../../util/scalingUtil";

export interface BudgetOverviewContentProps {
  travellerList: string[];
  travellerBudgets: number;
  travellerSplitExpenseSums: number[];
  currency: string;
  periodName: string;
  trafficLightActive: boolean;
  currentBudgetColor: string;
  averageDailySpending: number;
  dailyBudget: number;
  expenseSumNum: number;
  budgetNumber: number;
}

type TrafficLightStatus = "green" | "yellow" | "red" | null;

/** Same colors as the bars, so the dot and the bar never disagree. */
const STATUS_COLORS = {
  green: GlobalStyles.colors.primary500,
  yellow: GlobalStyles.colors.accent500,
  red: GlobalStyles.colors.error300,
};

type BudgetRowProps = {
  label: string;
  amount: string;
  progress: number;
  color: string;
};

/** Name and amount above the bar, so the amount never sits on the bar's gray. */
const BudgetRow = ({ label, amount, progress, color }: BudgetRowProps) => (
  <View style={styles.row}>
    <View style={styles.rowText}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.amount}>{amount}</Text>
    </View>
    <Progress.Bar
      color={color}
      unfilledColor={GlobalStyles.colors.gray600}
      borderWidth={0}
      progress={Math.min(progress, 1)}
      width={null}
      height={constantScale(6, 0.5)}
      borderRadius={dynamicScale(6)}
    />
  </View>
);

const BudgetOverviewContent = ({
  travellerList,
  travellerBudgets,
  travellerSplitExpenseSums,
  currency,
  periodName,
  trafficLightActive,
  currentBudgetColor,
  averageDailySpending,
  dailyBudget,
  expenseSumNum,
  budgetNumber,
}: BudgetOverviewContentProps) => {
  const hasMultipleTravellers = travellerList && travellerList.length > 1;
  const travellerCount = travellerList?.length || 1;
  const overBudgetColor =
    trafficLightActive && currentBudgetColor === GlobalStyles.colors.accent500
      ? GlobalStyles.colors.accent500
      : GlobalStyles.colors.error300;
  const colorFor = (progress: number) =>
    progress <= 1 ? GlobalStyles.colors.primary500 : overBudgetColor;

  const getTrafficLightStatus = (): TrafficLightStatus => {
    if (
      !trafficLightActive ||
      averageDailySpending <= 0 ||
      dailyBudget <= 0
    ) {
      return null;
    }

    if (expenseSumNum <= budgetNumber) {
      return "green";
    }

    if (averageDailySpending <= dailyBudget) {
      return "yellow";
    }

    return "red";
  };

  const trafficLightStatus = getTrafficLightStatus();
  const average = formatExpenseWithCurrency(
    averageDailySpending / travellerCount,
    currency,
  );
  const daily = formatExpenseWithCurrency(
    dailyBudget / travellerCount,
    currency,
  );

  return (
    <>
      {hasMultipleTravellers ? (
        <FlatList
          data={travellerList}
          keyExtractor={(name, index) => `${name}-${index}`}
          nestedScrollEnabled
          style={styles.travellerList}
          ListHeaderComponent={
            <Text style={styles.info}>
              {i18n.t("budgetPerTraveller")}:{" "}
              {formatExpenseWithCurrency(travellerBudgets, currency)} /{" "}
              {i18n.t(periodName)}
            </Text>
          }
          renderItem={({ item, index }) => {
            const progress =
              travellerSplitExpenseSums[index] / travellerBudgets;
            return (
              <BudgetRow
                label={item}
                amount={formatExpenseWithCurrency(
                  +travellerSplitExpenseSums[index].toFixed(2),
                  currency,
                )}
                progress={progress}
                color={colorFor(progress)}
              />
            );
          }}
        />
      ) : (
        <BudgetRow
          label={i18n.t(periodName)}
          amount={`${formatExpenseWithCurrency(
            +expenseSumNum.toFixed(2),
            currency,
          )} / ${formatExpenseWithCurrency(budgetNumber, currency)}`}
          progress={expenseSumNum / budgetNumber}
          color={colorFor(expenseSumNum / budgetNumber)}
        />
      )}
      {trafficLightStatus && (
        <View style={styles.status}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: STATUS_COLORS[trafficLightStatus] },
            ]}
          />
          <Text style={[styles.info, styles.statusText]}>
            {trafficLightStatus === "green" &&
              `${i18n.t("averageDailySpending")}: ${average}`}
            {trafficLightStatus === "yellow" &&
              `${i18n.t("overBudgetButAverage")} ${average}, ${i18n.t(
                "underDailyBudget",
              )} ${daily}`}
            {trafficLightStatus === "red" &&
              `${i18n.t("trafficLightOverBudgetAndAverage")}\n${i18n.t(
                "averageDailySpending",
              )}: ${average}\n${i18n.t("dailyBudget")}: ${daily}`}
          </Text>
        </View>
      )}
    </>
  );
};

export default BudgetOverviewContent;

const styles = StyleSheet.create({
  travellerList: {
    flexGrow: 0,
    maxHeight: dynamicScale(320, false, 0.5),
  },
  row: {
    paddingVertical: dynamicScale(8, true),
  },
  rowText: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: dynamicScale(6, true),
  },
  label: {
    flexShrink: 1,
    marginRight: dynamicScale(12),
    fontSize: dynamicScale(16, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  amount: {
    fontSize: dynamicScale(16, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.textColor,
  },
  info: {
    fontSize: dynamicScale(14, false, 0.5),
    lineHeight: dynamicScale(20, false, 0.5),
    color: GlobalStyles.colors.gray700,
  },
  status: {
    flexDirection: "row",
    marginTop: dynamicScale(8, true),
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: dynamicScale(5, false, 0.5),
    marginRight: 8,
  },
  statusText: { flex: 1 },
});
