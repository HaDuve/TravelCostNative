import React, { useCallback, useContext, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import PropTypes from "prop-types";
import * as Haptics from "expo-haptics";
import { Checkbox } from "react-native-paper";
import * as Progress from "react-native-progress";

import ExpenseCountryFlag from "../components/ExpensesOutput/ExpenseCountryFlag";
import ActionRow from "../components/UI/ActionRow";
import LoadingBarOverlay from "../components/UI/LoadingBarOverlay";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import { GlobalStyles } from "../constants/styles";
import { i18n } from "../i18n/i18n";
import { ExpensesContext } from "../store/expenses-context";
import {
  getMMKVObject,
  getMMKVString,
  MMKV_KEYS,
  setMMKVObject,
  setMMKVString,
} from "../store/mmkv";
import { TripContext } from "../store/trip-context";
import { UserContext } from "../store/user-context";
import { shadowRegressionStyles } from "../styles/shadow-regression-styles";
import { isToday } from "../util/date";
import safeLogError from "../util/error";
import { type ExpenseData, getAllExpensesData } from "../util/expense";
import { toExpenseNavigationDtos } from "../util/expense-navigation-dto";
import { fetchTripName, lookUpTripName } from "../util/http";
import { constantScale, dynamicScale } from "../util/scalingUtil";
import { formatExpenseWithCurrency } from "../util/string";
import { getTripData } from "../util/trip";
import {
  type SummaryTrip,
  summarizeTrips,
  type TripsSummary,
} from "../util/trip-summary";
import {
  patchActiveTripNameInList,
  type TripSummaryListItem,
} from "../util/trip-summary-cache";

type Totals = {
  summary: TripsSummary;
  expenses: ExpenseData[];
  /** Names of selected budgets that could not be read. */
  missing: string[];
};

/** Today's list, unless a budget was added, joined or left since. */
function readTodaysTripList(tripHistory: string[]) {
  const savedAt = getMMKVString(MMKV_KEYS.ALL_TRIPS_AS_OBJECT_CACHE_ISO_DATE);
  if (!savedAt || !isToday(new Date(savedAt))) return null;
  const trips: TripSummaryListItem[] | null = getMMKVObject(
    MMKV_KEYS.ALL_TRIPS_AS_OBJECT
  );
  const isSameList =
    trips?.length === tripHistory.length &&
    trips.every(({ tripid }) => tripHistory.includes(tripid));
  return isSameList ? trips : null;
}

const TripSummaryScreen = ({ navigation }) => {
  const { tripHistory } = useContext(UserContext);
  const tripCtx = useContext(TripContext);
  const { tripid: activeTripId, tripName: activeTripName } = tripCtx;
  const expCtx = useContext(ExpensesContext);
  const [isFetching, setIsFetching] = useState(false);
  const [allTrips, setAllTrips] = useState<TripSummaryListItem[]>([]);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [totals, setTotals] = useState<Totals | null>(null);
  const selectedTrips = allTrips.filter((trip) => trip.selected);

  const loadAllTrips = useCallback(async () => {
    if (!tripHistory) return;
    setHasLoadFailed(false);
    const cachedTrips = readTodaysTripList(tripHistory);
    if (cachedTrips) {
      setAllTrips(
        patchActiveTripNameInList(cachedTrips, activeTripId, activeTripName)
      );
      return;
    }

    setIsFetching(true);
    try {
      const trips: TripSummaryListItem[] = [];
      for (const tripid of tripHistory) {
        const tripname =
          tripid === activeTripId && activeTripName?.trim()
            ? activeTripName
            : (await fetchTripName(tripid)) || (await lookUpTripName(tripid));
        trips.push({ tripid, tripname, selected: true });
      }
      setAllTrips(trips);
      setMMKVObject(MMKV_KEYS.ALL_TRIPS_AS_OBJECT, trips);
      setMMKVString(
        MMKV_KEYS.ALL_TRIPS_AS_OBJECT_CACHE_ISO_DATE,
        new Date().toISOString()
      );
    } catch (error) {
      safeLogError(error);
      setHasLoadFailed(true);
    }
    setIsFetching(false);
  }, [activeTripId, activeTripName, tripHistory]);

  useFocusEffect(
    useCallback(() => {
      void loadAllTrips();
    }, [loadAllTrips])
  );

  function toggleTrip(tripid: string) {
    setTotals(null);
    setAllTrips((trips) =>
      trips.map((trip) =>
        trip.tripid === tripid ? { ...trip, selected: !trip.selected } : trip
      )
    );
  }

  async function readTrip(tripid: string): Promise<SummaryTrip | null> {
    if (tripid === activeTripId) {
      return { trip: tripCtx.getcurrentTrip(), expenses: expCtx.expenses };
    }
    try {
      const trip = await getTripData(tripid);
      const expenses = await getAllExpensesData(tripid);
      return trip && expenses ? { trip, expenses } : null;
    } catch (error) {
      safeLogError(error);
      return null;
    }
  }

  async function addUpSelectedTrips(): Promise<Totals> {
    if (totals) return totals;
    setIsFetching(true);
    const read: SummaryTrip[] = [];
    const missing: string[] = [];
    const otherCurrency: string[] = [];
    for (const { tripid, tripname } of selectedTrips) {
      const data = await readTrip(tripid);
      if (!data) {
        missing.push(tripname || i18n.t("unnamedBudget"));
      } else if (
        read.length > 0 &&
        data.trip.tripCurrency !== read[0].trip.tripCurrency
      ) {
        otherCurrency.push(tripid);
      } else {
        read.push(data);
      }
    }
    if (otherCurrency.length > 0) {
      Alert.alert(i18n.t("alertSameCurrencyTrips"));
      setAllTrips((trips) =>
        trips.map((trip) =>
          otherCurrency.includes(trip.tripid)
            ? { ...trip, selected: false }
            : trip
        )
      );
    }
    const nextTotals = {
      summary: summarizeTrips(read),
      expenses: read.flatMap(({ expenses }) => expenses),
      missing,
    };
    setTotals(nextTotals);
    setIsFetching(false);
    return nextTotals;
  }

  async function openCharts() {
    const { expenses } = await addUpSelectedTrips();
    navigation.navigate("FilteredPieCharts", {
      expenses: toExpenseNavigationDtos(expenses),
      dayString: `${i18n.t("summary")}\n${expenses.length} ${i18n.t(
        "expensesTab"
      )}`,
    });
  }

  const canAddUp = selectedTrips.length > 0;
  const header = (
    <ModalScreenHeader
      title={i18n.t("summary")}
      leading="close"
      leadingTestID="trip-summary-close"
      onLeadingPress={() => navigation.pop()}
    />
  );

  if (hasLoadFailed) {
    return (
      <View style={styles.container}>
        {header}
        <View style={styles.loadFailed}>
          <Text style={styles.loadFailedText} accessibilityRole="alert">
            {i18n.t("summaryLoadFailed")}
          </Text>
          <ActionRow
            testID="trip-summary-retry"
            tier="primary"
            label={i18n.t("retry")}
            icon="refresh-outline"
            showChevron={false}
            onPress={() => void loadAllTrips()}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {header}
      {isFetching ? (
        <LoadingBarOverlay />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {totals ? <SummaryTotals totals={totals} /> : null}
          <Text style={styles.heading} accessibilityRole="header">
            {i18n.t("myBudgets")}
          </Text>
          {allTrips.map((trip) => (
            <Pressable
              key={trip.tripid}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: trip.selected }}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                toggleTrip(trip.tripid);
              }}
              style={({ pressed }) => [
                trip.selected
                  ? shadowRegressionStyles.tripSummaryTripItemSelected
                  : shadowRegressionStyles.tripSummaryTripItem,
                styles.tripItem,
                pressed && GlobalStyles.pressed,
              ]}
            >
              <Checkbox
                color={GlobalStyles.colors.primary700}
                status={trip.selected ? "checked" : "unchecked"}
              />
              <Text style={styles.tripItemText} numberOfLines={2}>
                {trip.tripname || i18n.t("unnamedBudget")}
              </Text>
            </Pressable>
          ))}
          <View style={styles.actions}>
            {totals ? null : (
              <ActionRow
                testID="trip-summary-summary"
                tier="gradient"
                label={i18n.t("summaryAddUp")}
                hint={canAddUp ? undefined : i18n.t("summarySelectOne")}
                icon="document-text-outline"
                showChevron={false}
                disabled={!canAddUp}
                onPress={() => void addUpSelectedTrips()}
              />
            )}
            <ActionRow
              testID="trip-summary-charts"
              label={i18n.t("charts")}
              icon="pie-chart-outline"
              disabled={!canAddUp}
              onPress={() => void openCharts()}
            />
          </View>
        </ScrollView>
      )}
    </View>
  );
};

/** What the selected budgets come to, largest number first. */
function SummaryTotals({ totals }: { totals: Totals }) {
  const { summary, expenses, missing } = totals;
  const { currency, totalBudget, totalCost } = summary;
  const progress = totalBudget > 0 ? totalCost / totalBudget : 0;
  const money = (amount: number) => formatExpenseWithCurrency(amount, currency);
  const averages: [string, number][] = [
    ["averageCostPerDay", summary.averageCostPerDay],
    ["averageCostPerMonth", summary.averageCostPerMonth],
    ["averageCostPerYear", summary.averageCostPerYear],
  ];
  // The average of a single one is the total again.
  if (summary.countries.length > 1) {
    averages.push(["averageCostPerCountry", summary.averageCostPerCountry]);
  }
  if (summary.numberOfTrips > 1) {
    averages.push(["averageCostPerTrip", summary.averageCostPerTrip]);
  }
  if (summary.travellersAndTheirCosts.length > 1) {
    averages.push(["averageCostPerTraveller", summary.averageCostPerTraveller]);
  }

  return (
    <View style={styles.totals} testID="trip-summary-totals">
      <Text style={styles.totalLabel}>
        {`${i18n.t("totalCosts")} (${summary.numberOfTrips} ${i18n.t(
          summary.numberOfTrips === 1 ? "trip" : "trips"
        )})`}
      </Text>
      <Text style={styles.totalAmount}>{money(totalCost)}</Text>
      {totalBudget > 0 ? (
        <>
          <Progress.Bar
            color={
              progress > 1
                ? GlobalStyles.colors.errorGrayed
                : GlobalStyles.colors.primary500
            }
            unfilledColor={GlobalStyles.colors.gray600}
            borderWidth={0}
            borderRadius={dynamicScale(8, false, 0.5)}
            progress={Math.min(progress, 1)}
            height={constantScale(12, 0.5)}
            width={null}
            style={styles.bar}
          />
          <SummaryRow
            label={i18n.t("summaryBudget")}
            value={money(totalBudget)}
          />
        </>
      ) : null}
      {missing.length > 0 ? (
        <Text style={styles.missing} accessibilityRole="alert">
          {i18n.t("summaryMissing", { names: missing.join(", ") })}
        </Text>
      ) : null}

      {summary.countries.length > 0 ? (
        <View style={styles.countries}>
          <Text style={styles.rowLabel}>{i18n.t("countries")}</Text>
          <View style={styles.flags}>
            {summary.countries.map((country) => (
              <ExpenseCountryFlag
                key={country}
                countryName={country}
                style={GlobalStyles.countryFlagStyle}
                containerStyle={styles.flag}
              />
            ))}
          </View>
        </View>
      ) : null}
      {summary.numberOfDays > 0 ? (
        <SummaryRow
          label={i18n.t("summaryDays")}
          value={String(summary.numberOfDays)}
        />
      ) : null}
      <SummaryRow label={i18n.t("expenses")} value={String(expenses.length)} />
      {averages.map(([key, amount]) =>
        amount > 0 && isFinite(amount) ? (
          <SummaryRow key={key} label={i18n.t(key)} value={money(amount)} />
        ) : null
      )}

      {summary.travellersAndTheirCosts.length > 1 ? (
        <>
          <Text style={styles.subheading} accessibilityRole="header">
            {i18n.t("summaryPerNomad")}
          </Text>
          {summary.travellersAndTheirCosts.map(({ traveller, cost }) => (
            <SummaryRow
              key={traveller}
              label={traveller}
              value={money(+cost.toFixed(2))}
            />
          ))}
        </>
      ) : null}
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default TripSummaryScreen;

TripSummaryScreen.propTypes = {
  navigation: PropTypes.object,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  scrollContent: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingHorizontal: dynamicScale(16, false, 0.5),
    paddingBottom: dynamicScale(48, false, 0.5),
  },
  loadFailed: {
    padding: dynamicScale(24),
    gap: dynamicScale(24, true),
  },
  loadFailedText: {
    fontSize: dynamicScale(16, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  heading: {
    fontSize: dynamicScale(20, false, 0.5),
    fontWeight: "bold",
    color: GlobalStyles.colors.textColor,
    marginTop: dynamicScale(16, true),
    marginBottom: dynamicScale(8, true),
  },
  tripItem: {
    marginHorizontal: 0,
    minHeight: 48,
  },
  tripItemText: {
    flex: 1,
    fontSize: dynamicScale(16, false, 0.5),
    fontWeight: "500",
    color: GlobalStyles.colors.textColor,
  },
  actions: {
    marginTop: dynamicScale(24, true),
  },
  totals: {
    marginTop: dynamicScale(8, true),
    marginBottom: dynamicScale(16, true),
  },
  totalLabel: {
    fontSize: dynamicScale(14, false, 0.5),
    color: GlobalStyles.colors.gray700,
  },
  totalAmount: {
    fontSize: dynamicScale(32, false, 0.5),
    fontWeight: "bold",
    color: GlobalStyles.colors.textColor,
    marginBottom: dynamicScale(8, true),
  },
  bar: {
    marginBottom: dynamicScale(8, true),
  },
  missing: {
    fontSize: dynamicScale(14, false, 0.5),
    color: GlobalStyles.colors.error500,
    marginVertical: dynamicScale(8, true),
  },
  countries: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: dynamicScale(12),
  },
  flags: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },
  flag: {
    padding: dynamicScale(4, false, 0.5),
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: dynamicScale(12),
    paddingVertical: dynamicScale(6, true),
  },
  rowLabel: {
    flexShrink: 1,
    fontSize: dynamicScale(15, false, 0.5),
    color: GlobalStyles.colors.gray700,
  },
  rowValue: {
    fontSize: dynamicScale(15, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.textColor,
  },
  subheading: {
    fontSize: dynamicScale(17, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.textColor,
    marginTop: dynamicScale(16, true),
    marginBottom: dynamicScale(4, true),
  },
});
