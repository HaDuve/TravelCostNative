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
import { Ionicons } from "@expo/vector-icons";

import MeterBar from "../components/charts/MeterBar";
import ExpenseCountryFlag from "../components/ExpensesOutput/ExpenseCountryFlag";
import { ControlFrame } from "../components/layout/ContentFrame";
import ActionRow from "../components/UI/ActionRow";
import Avatar from "../components/UI/Avatar";
import LoadingBarOverlay from "../components/UI/LoadingBarOverlay";
import ModalFooter from "../components/UI/ModalFooter";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import { GlobalStyles } from "../constants/styles";
import {
  cardStyle,
  Colors,
  CONTROL_HEIGHT,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../constants/theme";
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
import { useLayoutProfile } from "../store/layout-context";
import { isToday } from "../util/date";
import safeLogError from "../util/error";
import { type ExpenseData, getAllExpensesData } from "../util/expense";
import { toExpenseNavigationDtos } from "../util/expense-navigation-dto";
import { fetchTripName, lookUpTripName } from "../util/http";
import { controlWidthStyle } from "../util/layout";
import { formatExpenseWithCurrency, TITLE_SEPARATOR } from "../util/string";
import { getTripData } from "../util/trip";
import {
  type SummaryTrip,
  summarizeTrips,
  type TripsSummary,
} from "../util/trip-summary";
import {
  keepTripSelection,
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
  const layout = useLayoutProfile();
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
      const named = patchActiveTripNameInList(
        cachedTrips,
        activeTripId,
        activeTripName
      );
      setAllTrips((shown) => keepTripSelection(named, shown));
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
      setAllTrips((shown) => keepTripSelection(trips, shown));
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
      dayString: `${i18n.t("summary")}${TITLE_SEPARATOR}${
        expenses.length
      } ${i18n.t("expensesTab")}`,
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
        <View style={[styles.loadFailed, controlWidthStyle(layout)]}>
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
        <>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { padding: layout.space(3), paddingBottom: layout.space(6) },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {totals ? <SummaryTotals totals={totals} /> : null}
            <Text style={styles.heading} accessibilityRole="header">
              {i18n.t("myBudgets")}
            </Text>
            <View style={styles.group}>
              {allTrips.map((trip, index) => (
                <Pressable
                  key={trip.tripid}
                  testID={`trip-summary-trip-${trip.tripid}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: trip.selected }}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    toggleTrip(trip.tripid);
                  }}
                  style={({ pressed }) => [
                    styles.tripItem,
                    pressed && Pressed.dim,
                  ]}
                >
                  {index > 0 && <View style={styles.tripSeparator} />}
                  <Ionicons
                    name={trip.selected ? "checkmark-circle" : "ellipse-outline"}
                    size={scaled(24)}
                    color={trip.selected ? Colors.brand : Colors.ink4}
                  />
                  <Text style={styles.tripItemText} numberOfLines={2}>
                    {trip.tripname || i18n.t("unnamedBudget")}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <ModalFooter testID="trip-summary-footer">
            <ControlFrame layout={layout} style={styles.actions}>
              {totals ? null : (
                <ActionRow
                  testID="trip-summary-summary"
                  tier="primary"
                  label={i18n.t("summaryAddUp")}
                  hint={canAddUp ? undefined : i18n.t("summarySelectOne")}
                  icon="document-text-outline"
                  showChevron={false}
                  disabled={!canAddUp}
                  style={styles.action}
                  onPress={() => void addUpSelectedTrips()}
                />
              )}
              <ActionRow
                testID="trip-summary-charts"
                label={i18n.t("charts")}
                icon="pie-chart-outline"
                disabled={!canAddUp}
                style={styles.action}
                onPress={() => void openCharts()}
              />
            </ControlFrame>
          </ModalFooter>
        </>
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

  const rows: React.ReactNode[] = [];
  if (summary.countries.length > 0) {
    rows.push(
      <View key="countries" style={styles.row}>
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
    );
  }
  if (summary.numberOfDays > 0) {
    rows.push(
      <SummaryRow
        key="days"
        label={i18n.t("summaryDays")}
        value={String(summary.numberOfDays)}
      />
    );
  }
  rows.push(
    <SummaryRow
      key="expenses"
      label={i18n.t("expenses")}
      value={String(expenses.length)}
    />
  );
  for (const [key, amount] of averages) {
    if (amount > 0 && isFinite(amount)) {
      rows.push(
        <SummaryRow key={key} label={i18n.t(key)} value={money(amount)} />
      );
    }
  }

  return (
    <View style={styles.totals} testID="trip-summary-totals">
      <View style={styles.hero}>
        <Text style={styles.totalLabel}>
          {`${i18n.t("totalCosts")} (${summary.numberOfTrips} ${i18n.t(
            summary.numberOfTrips === 1 ? "trip" : "trips"
          )})`}
        </Text>
        <Text
          style={styles.totalAmount}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {money(totalCost)}
        </Text>
        {totalBudget > 0 ? (
          <>
            <View style={styles.bar}>
              <MeterBar
                testID="trip-summary-meter"
                color={progress > 1 ? Colors.negative : Colors.brand2}
                progress={progress}
              />
            </View>
            <SummaryRow
              label={i18n.t("summaryBudget")}
              value={money(totalBudget)}
              plain
            />
          </>
        ) : null}
        {missing.length > 0 ? (
          <Text style={styles.missing} accessibilityRole="alert">
            {i18n.t("summaryMissing", { names: missing.join(", ") })}
          </Text>
        ) : null}
      </View>

      <View style={styles.group}>
        {rows.map((row, index) => (
          <View key={(row as React.ReactElement).key ?? index}>
            {index > 0 && <View style={styles.separator} />}
            {row}
          </View>
        ))}
      </View>

      {summary.travellersAndTheirCosts.length > 1 ? (
        <>
          <Text style={styles.heading} accessibilityRole="header">
            {i18n.t("summaryPerNomad")}
          </Text>
          <View style={styles.group}>
            {summary.travellersAndTheirCosts.map(
              ({ traveller, cost }, index) => (
                <View key={traveller}>
                  {index > 0 && <View style={styles.separator} />}
                  <SummaryRow
                    label={traveller}
                    value={money(+cost.toFixed(2))}
                    avatar
                  />
                </View>
              )
            )}
          </View>
        </>
      ) : null}
    </View>
  );
}

function SummaryRow({
  label,
  value,
  avatar = false,
  plain = false,
}: {
  label: string;
  value: string;
  /** The label is a Nomad: lead the row with their initial. */
  avatar?: boolean;
  /** Not a row of a card: no inset. */
  plain?: boolean;
}) {
  return (
    <View style={[styles.row, plain && styles.rowPlain]}>
      {avatar ? <Avatar name={label} size={28} /> : null}
      <Text style={styles.rowLabel} numberOfLines={2}>
        {label}
      </Text>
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
    backgroundColor: Colors.canvas,
  },
  scrollContent: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  loadFailed: {
    padding: 16,
    gap: 16,
  },
  loadFailedText: {
    ...Type.callout,
  },
  heading: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    marginTop: 20,
    marginBottom: 8,
    marginHorizontal: 16,
  },
  /** Rows that belong together, as one white card. */
  group: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    overflow: "hidden",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
    backgroundColor: Colors.line,
  },
  tripItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: CONTROL_HEIGHT,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  tripSeparator: {
    position: "absolute",
    top: 0,
    left: 16 + scaled(24) + 12,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.line,
  },
  tripItemText: {
    ...Type.callout,
    flex: 1,
  },
  actions: {
    gap: 10,
  },
  action: {
    marginBottom: 0,
  },
  totals: {
    gap: 12,
  },
  hero: {
    ...cardStyle,
    borderRadius: Radius.xl,
    padding: 20,
  },
  totalLabel: {
    ...Type.overline,
  },
  totalAmount: {
    ...Type.display,
    ...Type.numeric,
    marginTop: 4,
  },
  bar: {
    // MeterBar fills its row
    flexDirection: "row",
    marginTop: 12,
    marginBottom: 4,
  },
  missing: {
    ...Type.footnote,
    color: Colors.negativeText,
    marginTop: 8,
  },
  flags: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },
  flag: {
    padding: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: scaled(48),
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  rowPlain: {
    minHeight: 0,
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  rowLabel: {
    ...Type.subhead,
    color: Colors.ink2,
    flex: 1,
  },
  rowValue: {
    ...Type.subheadStrong,
    ...Type.numeric,
  },
});
