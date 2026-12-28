import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import PropTypes from "prop-types";
import * as Haptics from "expo-haptics";
import * as Progress from "react-native-progress";

import { GlobalStyles } from "../../constants/styles";
import { useRefreshOnReturn } from "../../hooks/useRefreshOnReturn";
import { i18n } from "../../i18n/i18n";
import { ExpensesContext } from "../../store/expenses-context";
import {
  getMMKVObject,
  MMKV_KEY_PATTERNS,
  setMMKVObject,
} from "../../store/mmkv";
import { NetworkContext } from "../../store/network-context";
import { SettingsContext } from "../../store/settings-context";
import { TripContext } from "../../store/trip-context";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import {
  hasDailyBudget,
  hasTotalBudget,
  isBudgetFree,
} from "../../util/budget-free";
import safeLogError from "../../util/error";
import { getAllExpensesData } from "../../util/expense";
import { fetchTripName, getTravellers } from "../../util/http";
import { normalizeTravellers } from "../../util/normalize-travellers";
import { constantScale, dynamicScale } from "../../util/scalingUtil";
import {
  formatExpenseWithCurrency,
  truncateString,
} from "../../util/string";
import type { Traveller } from "../../util/traveler";
import { getTripData } from "../../util/trip";
import {
  buildTripCard,
  type TripCard,
  type TripCardSource,
} from "../../util/trip-card";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import { FittingCurrencyAmountPair } from "../UI/FittingCurrencyAmount";

type TripHistoryItemProps = {
  tripid: string;
  trips: string[];
  /** Makes this trip the Active trip; without it the card has no button. */
  onSwitch?: (tripid: string) => void;
  switchingTripId?: string | null;
};

function readCachedCard(tripid: string): TripCard | null {
  const card: TripCard | null = getMMKVObject(
    MMKV_KEY_PATTERNS.TRIP_HISTORY_ITEM(tripid)
  );
  // Without a currency it was saved from a load that had failed.
  if (!card?.tripCurrency) return null;
  return { ...card, travellers: normalizeTravellers(card.travellers) };
}

function TripHistoryItem({
  tripid,
  trips,
  onSwitch,
  switchingTripId,
}: TripHistoryItemProps) {
  const navigation = useNavigation();
  const tripCtx = useContext(TripContext);
  const expenseCtx = useContext(ExpensesContext);
  const { isConnected, strongConnection } = useContext(NetworkContext);
  const hideSpecial = useContext(SettingsContext).settings.hideSpecialExpenses;
  const isActive = tripCtx.tripid == tripid;
  const activeTrip = isActive ? tripCtx : null;
  const activeExpenses = isActive ? expenseCtx.expenses : null;
  const returns = useRefreshOnReturn();

  const [cachedCard] = useState(() => readCachedCard(tripid));
  const [loaded, setLoaded] = useState<TripCardSource | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const isLoadingRef = useRef(false);
  const rosterRef = useRef<Traveller[] | null>(null);

  const load = useCallback(async () => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    setHasFailed(false);
    try {
      const trip = await getTripData(tripid);
      if (!trip) throw new Error("trip not found");
      const tripName = trip.tripName ?? (await fetchTripName(tripid));
      const expenses = await getAllExpensesData(tripid);
      rosterRef.current ??= await getTravellers(tripid);
      setLoaded({
        trip: { ...trip, tripName },
        expenses,
        travellers: rosterRef.current ?? trip.travellers ?? [],
      });
    } catch (error) {
      safeLogError(error);
      setHasFailed(true);
    }
    isLoadingRef.current = false;
  }, [tripid]);

  // Coming back from the form shows what was just saved; the daily copies in
  // getTripData and getAllExpensesData keep this off the network.
  useEffect(() => {
    if (!isActive) void load();
  }, [isActive, isConnected, load, returns]);

  const card = useMemo<TripCard | null>(() => {
    const options = { now: new Date(), hideSpecial };
    if (!activeTrip) {
      return loaded ? buildTripCard(loaded, options) : cachedCard;
    }
    if (!activeTrip.tripCurrency) return cachedCard;
    return buildTripCard(
      {
        trip: activeTrip,
        expenses: activeExpenses ?? [],
        travellers: activeTrip.travellers,
      },
      options
    );
  }, [activeExpenses, activeTrip, cachedCard, hideSpecial, loaded]);

  useEffect(() => {
    if (card && card !== cachedCard) {
      setMMKVObject(MMKV_KEY_PATTERNS.TRIP_HISTORY_ITEM(tripid), card);
    }
  }, [cachedCard, card, tripid]);

  const showsFailure = !card && hasFailed;

  function pressHandler() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (showsFailure) {
      void load();
      return;
    }
    if (!isConnected || !strongConnection) {
      Alert.alert(i18n.t("noConnection"), i18n.t("checkConnectionError"));
      return;
    }
    trackEvent(VexoEvents.TRIP_LIST_ITEM_PRESSED, {
      tripId: tripid,
      isActiveTrip: isActive,
    });
    // useNavigation() is untyped in this screen tree
    (
      navigation as { navigate: (screen: string, params?: object) => void }
    ).navigate(
      "ManageTrip",
      card?.isImplicitDefault
        ? { tripId: tripid, trips: trips, mode: "promote" }
        : { tripId: tripid, trips: trips }
    );
  }

  const canSwitch = !isActive && !!onSwitch && !showsFailure;

  return (
    <Pressable
      accessibilityRole="button"
      // VoiceOver cannot reach a button inside a button.
      accessibilityActions={
        canSwitch ? [{ name: "switch", label: i18n.t("setActive") }] : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "switch") onSwitch?.(tripid);
      }}
      onPress={pressHandler}
      style={({ pressed }) => pressed && GlobalStyles.pressedTripListItem}
    >
      <View
        testID={`trip-history-card-${tripid}`}
        style={[
          styles.card,
          shadowRegressionStyles.tripHistoryCard,
          isActive && styles.activeCard,
        ]}
      >
        {card ? (
          <>
            <View style={styles.titleRow}>
              <Text style={styles.name} numberOfLines={2}>
                {card.isImplicitDefault
                  ? i18n.t("yourBudget")
                  : card.tripName || i18n.t("unnamedBudget")}
              </Text>
              {isActive ? (
                <View style={styles.activePill} testID="active-trip-pill">
                  <Text style={styles.pillText}>
                    {i18n.t("activeTripLabel")}
                  </Text>
                </View>
              ) : null}
              {canSwitch && switchingTripId === tripid ? (
                <ActivityIndicator
                  testID={`trip-switching-${tripid}`}
                  color={GlobalStyles.colors.primary700}
                  style={styles.switching}
                />
              ) : null}
              {canSwitch && switchingTripId !== tripid ? (
                <Pressable
                  testID={`trip-switch-${tripid}`}
                  accessibilityRole="button"
                  accessibilityLabel={i18n.t("setActive")}
                  disabled={!!switchingTripId}
                  hitSlop={8}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onSwitch(tripid);
                  }}
                  style={({ pressed }) => [
                    styles.switchButton,
                    pressed && GlobalStyles.pressed,
                  ]}
                >
                  <Text style={styles.pillText}>{i18n.t("switchBudget")}</Text>
                </Pressable>
              ) : null}
            </View>
            {card.isImplicitDefault ? (
              <Text style={styles.implicitSubtitle}>
                {i18n.t("implicitBudgetExpenseCount", {
                  count: card.expenseCount,
                })}
              </Text>
            ) : null}
            <TripCardAmounts card={card} />
            {card.travellers.length > 1 ? (
              <View style={styles.travellers} testID="trip-travellers-wrap">
                {card.travellers.map((traveller) => (
                  <TravellerChip
                    key={traveller.uid || traveller.userName}
                    traveller={traveller}
                  />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.statusRow}>
            {showsFailure ? null : (
              <ActivityIndicator color={GlobalStyles.colors.primary700} />
            )}
            <Text
              style={styles.status}
              accessibilityRole={showsFailure ? "alert" : undefined}
            >
              {i18n.t(showsFailure ? "budgetLoadFailed" : "loadingYourTrip")}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Spent, set budgets and the bar. A budget-free trip only shows what is spent. */
function TripCardAmounts({ card }: { card: TripCard }) {
  const { tripCurrency, sumOfExpenses, progress } = card;
  const isOverBudget = progress > 1;
  const amountStyle = [
    styles.amount,
    isOverBudget && { color: GlobalStyles.colors.errorGrayed },
  ];

  if (isBudgetFree(card)) {
    return (
      <Text style={amountStyle}>
        {formatExpenseWithCurrency(sumOfExpenses, tripCurrency)}
      </Text>
    );
  }
  return (
    <>
      <View style={styles.amountRow}>
        <FittingCurrencyAmountPair
          spent={sumOfExpenses}
          budget={Number(card.totalBudget) || 0}
          currency={tripCurrency}
          locale={i18n.locale}
          textStyle={amountStyle}
          containerStyle={styles.amountPair}
          rowStyle={styles.amountPairRow}
          noBudget={!hasTotalBudget(card)}
        />
        {hasDailyBudget(card) ? (
          <Text style={styles.daily}>
            {i18n.t("daily")}
            {": "}
            {formatExpenseWithCurrency(Number(card.dailyBudget), tripCurrency)}
          </Text>
        ) : null}
      </View>
      <Progress.Bar
        color={
          isOverBudget
            ? GlobalStyles.colors.errorGrayed
            : GlobalStyles.colors.primary500
        }
        unfilledColor={GlobalStyles.colors.gray600}
        borderWidth={0}
        borderRadius={dynamicScale(8, false, 0.5)}
        progress={Math.min(progress, 1)}
        height={constantScale(12, 0.5)}
        width={null}
      />
    </>
  );
}

function TravellerChip({ traveller }: { traveller: Traveller }) {
  if (!traveller?.userName) return null;
  return (
    <View
      testID={`trip-traveller-${traveller.uid || traveller.userName}`}
      style={[shadowRegressionStyles.tripTravellerChip, styles.travellerCard]}
    >
      <View style={shadowRegressionStyles.tripTravellerAvatar}>
        <Text style={styles.avatarText}>{traveller.userName.charAt(0)}</Text>
      </View>
      <Text style={styles.travellerNameText} numberOfLines={1}>
        {truncateString(traveller.userName, 10)}
      </Text>
    </View>
  );
}

export default TripHistoryItem;

TripHistoryItem.propTypes = {
  tripid: PropTypes.string.isRequired,
  trips: PropTypes.array,
  onSwitch: PropTypes.func,
  switchingTripId: PropTypes.string,
};

const styles = StyleSheet.create({
  card: {
    padding: dynamicScale(14),
    marginVertical: dynamicScale(8, true),
    gap: dynamicScale(8, true),
    borderRadius: dynamicScale(12, false, 0.5),
    borderWidth: 2,
    borderColor: "transparent",
  },
  activeCard: {
    borderColor: GlobalStyles.colors.primary400,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: dynamicScale(12),
  },
  name: {
    flex: 1,
    fontSize: dynamicScale(17, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.textColor,
  },
  activePill: {
    backgroundColor: GlobalStyles.colors.primary50,
    paddingHorizontal: dynamicScale(10),
    paddingVertical: dynamicScale(4, true),
    borderRadius: 99,
  },
  switchButton: {
    paddingHorizontal: dynamicScale(12),
    paddingVertical: dynamicScale(4, true),
    borderRadius: 99,
    borderWidth: 1,
    borderColor: GlobalStyles.colors.primary700,
  },
  pillText: {
    fontSize: dynamicScale(13, false, 0.5),
    color: GlobalStyles.colors.primary700,
    fontWeight: "600",
  },
  switching: {
    paddingHorizontal: dynamicScale(12),
  },
  implicitSubtitle: {
    fontSize: dynamicScale(13, false, 0.5),
    color: GlobalStyles.colors.gray700,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: dynamicScale(12),
  },
  amountPair: {
    flex: 1,
    width: undefined,
  },
  amountPairRow: {
    justifyContent: "flex-start",
  },
  amount: {
    fontSize: dynamicScale(15, false, 0.5),
    color: GlobalStyles.colors.primary700,
    fontWeight: "bold",
  },
  daily: {
    fontSize: dynamicScale(13, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  travellers: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: "100%",
    gap: dynamicScale(8),
  },
  travellerCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: dynamicScale(6, false, 0.5),
    borderRadius: dynamicScale(16, false, 0.5),
    maxWidth: "100%",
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
  statusRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: dynamicScale(12),
  },
  status: {
    flex: 1,
    fontSize: dynamicScale(15, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
});
