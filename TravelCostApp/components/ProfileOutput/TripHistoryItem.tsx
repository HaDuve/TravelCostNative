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

import {
  cardStyle,
  Colors,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";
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
import {
  hasDailyBudget,
  hasTotalBudget,
  isBudgetFree,
} from "../../util/budget-free";
import safeLogError from "../../util/error";
import { getAllExpensesData } from "../../util/expense";
import { fetchTripName, getTravellers } from "../../util/http";
import { normalizeTravellers } from "../../util/normalize-travellers";
import { formatExpenseWithCurrency } from "../../util/string";
import type { Traveller } from "../../util/traveler";
import { getTripData } from "../../util/trip";
import {
  buildTripCard,
  type TripCard,
  type TripCardSource,
} from "../../util/trip-card";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import MeterBar from "../charts/MeterBar";
import Avatar from "../UI/Avatar";
import { FittingCurrencyAmountPair } from "../UI/FittingCurrencyAmount";

type TripHistoryItemProps = {
  tripid: string;
  trips: string[];
  /** Makes this trip the Active trip; without it the card has no button. */
  onSwitch?: (tripid: string) => void;
  switchingTripId?: string | null;
  /** Takes the whole height it is given, for a row of cards side by side. */
  fill?: boolean;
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
  fill = false,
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
      style={({ pressed }) => [
        fill && styles.fill,
        pressed && Pressed.scale,
      ]}
    >
      <View
        testID={`trip-history-card-${tripid}`}
        style={[
          styles.card,
          fill && styles.fill,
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
                  color={Colors.brand2}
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
                    pressed && Pressed.dim,
                  ]}
                >
                  <Text style={styles.switchText}>
                    {i18n.t("switchBudget")}
                  </Text>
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
              <ActivityIndicator color={Colors.brand2} />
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

/**
 * Spent, total budget and daily budget share one line of the card. They grow
 * with the text size of the device as far as that line has room: beyond it
 * the budget was cut off ("888,29 €/1.5").
 */
const AMOUNT_MAX_FONT_SCALE = 1.3;

/** Spent, set budgets and the bar. A budget-free trip only shows what is spent. */
function TripCardAmounts({ card }: { card: TripCard }) {
  const { tripCurrency, sumOfExpenses, progress } = card;
  const isOverBudget = progress > 1;
  const amountStyle = [styles.amount, isOverBudget && styles.amountOver];

  if (isBudgetFree(card)) {
    return (
      <Text style={amountStyle} maxFontSizeMultiplier={AMOUNT_MAX_FONT_SCALE}>
        {formatExpenseWithCurrency(sumOfExpenses, tripCurrency)}
      </Text>
    );
  }
  return (
    <View style={styles.amounts}>
      <View style={styles.amountRow}>
        <FittingCurrencyAmountPair
          spent={sumOfExpenses}
          budget={Number(card.totalBudget) || 0}
          currency={tripCurrency}
          textStyle={amountStyle}
          containerStyle={styles.amountPair}
          rowStyle={styles.amountPairRow}
          noBudget={!hasTotalBudget(card)}
          maxFontSizeMultiplier={AMOUNT_MAX_FONT_SCALE}
        />
        {hasDailyBudget(card) ? (
          <Text
            style={styles.daily}
            numberOfLines={1}
            maxFontSizeMultiplier={AMOUNT_MAX_FONT_SCALE}
          >
            {i18n.t("daily")}
            {": "}
            {formatExpenseWithCurrency(Number(card.dailyBudget), tripCurrency)}
          </Text>
        ) : null}
      </View>
      <View style={styles.meter}>
        <MeterBar
          testID="trip-card-meter"
          color={isOverBudget ? Colors.negative : Colors.brand2}
          progress={progress}
        />
      </View>
    </View>
  );
}

function TravellerChip({ traveller }: { traveller: Traveller }) {
  if (!traveller?.userName) return null;
  return (
    <View
      testID={`trip-traveller-${traveller.uid || traveller.userName}`}
      style={styles.travellerChip}
    >
      <Avatar name={traveller.userName} size={20} />
      <Text style={styles.travellerName} numberOfLines={1}>
        {traveller.userName}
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
  fill: PropTypes.bool,
};

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  card: {
    ...cardStyle,
    padding: 16,
    marginVertical: 6,
    gap: 12,
    // room for the frame of the Active trip, so cards keep their size
    borderWidth: 2,
    borderColor: "transparent",
  },
  activeCard: {
    borderColor: Colors.brand2,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  name: {
    ...Type.headline,
    flex: 1,
  },
  activePill: {
    backgroundColor: Colors.tint,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    // as tall as the button of the other cards, frame included
    borderWidth: 1,
    borderColor: "transparent",
  },
  pillText: {
    ...Type.footnoteStrong,
    color: Colors.brand,
  },
  switchButton: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
  },
  switchText: {
    ...Type.footnoteStrong,
    color: Colors.brand,
  },
  switching: {
    paddingHorizontal: 12,
  },
  implicitSubtitle: {
    ...Type.footnote,
    color: Colors.ink2,
    marginTop: -8,
  },
  amounts: {
    gap: 8,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 12,
  },
  amountPair: {
    flex: 1,
    width: undefined,
  },
  amountPairRow: {
    justifyContent: "flex-start",
  },
  amount: {
    ...Type.subheadStrong,
    ...Type.numeric,
  },
  amountOver: {
    color: Colors.negativeText,
  },
  daily: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink2,
  },
  meter: {
    // MeterBar fills its row
    flexDirection: "row",
  },
  travellers: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: "100%",
    gap: 6,
  },
  travellerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: 10,
    borderRadius: Radius.pill,
    maxWidth: "100%",
    backgroundColor: Colors.canvas,
  },
  travellerName: {
    ...Type.footnote,
    color: Colors.ink2,
    flexShrink: 1,
    maxWidth: scaled(140),
  },
  statusRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  status: {
    ...Type.subhead,
    flex: 1,
    color: Colors.ink2,
  },
});
