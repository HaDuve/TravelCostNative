import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { i18n } from "../i18n/i18n";

import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Toast from "react-native-toast-message";
import ErrorOverlay from "../components/UI/ErrorOverlay";
import ActionRow from "../components/UI/ActionRow";
import Avatar from "../components/UI/Avatar";
import EmptyState from "../components/UI/EmptyState";
import MiniSyncIndicator from "../components/UI/MiniSyncIndicator";
import RoundIconButton from "../components/UI/RoundIconButton";
import RowCard, { rowPosition } from "../components/UI/RowCard";
import SegmentedControl from "../components/UI/SegmentedControl";
import {
  cardStyle,
  Colors,
  Pressed,
  Radius,
  scaled,
  Type,
  withAlpha,
} from "../constants/theme";
import { TripContext } from "../store/trip-context";
import {
  areSplitListsEqual,
  rollupOpenBalances,
  simplifySplits,
} from "../util/split";
import PropTypes from "prop-types";
import { UserContext } from "../store/user-context";
import { AuthContext } from "../store/auth-context";
import SplitHistoryHost, {
  type SplitHistoryHostHandle,
} from "../components/SplitSummary/SplitHistoryHost";
import { appendSplitHistoryEntry } from "../util/http";
import { buildSplitHistoryEntry } from "../util/split-history";
import { ExpensesContext } from "../store/expenses-context";
import {
  ExpenseData,
  Split,
  isPaidString,
  getEffectivePaidBack,
} from "../util/expense";
import { toExpenseNavigationDtos } from "../util/expense-navigation-dto";
import { formatExpenseWithCurrency } from "../util/string";
import { tripHeaderName } from "../util/trip-display-name";
import * as Haptics from "expo-haptics";
import safeLogError from "../util/error";
import { trackEvent } from "../util/vexo-tracking";
import { VexoEvents } from "../util/vexo-constants";
import TabPage from "../components/layout/TabPage";
import TabScreenHeader from "../components/layout/TabScreenHeader";
import { useLayoutProfile } from "../store/layout-context";
import { PINNED_HEADER_FADE_HEIGHT } from "../styles/trip-period-layout-tokens";

type BalanceView = "all" | "simplified";

/** Width of the column with the totals and the actions when the list stands beside it. */
const SIDE_COLUMN_WIDTH = scaled(340);
const AVATAR_SIZE = 40;
const FOOTER_FADE = 20;

const SplitSummaryScreen = ({ navigation }) => {
  const {
    tripid,
    tripName,
    isImplicitDefault,
    tripCurrency,
    fetchAndSettleCurrentTrip,
    isPaid,
    isPaidTimestamp,
  } = useContext(TripContext);
  const { userName } = useContext(UserContext);
  const { uid } = useContext(AuthContext);
  const historyHostRef = useRef<SplitHistoryHostHandle>(null);
  const { expenses } = useContext(ExpensesContext);
  // avoid rerenders
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState();
  const layout = useLayoutProfile();
  const gutter = layout.space(3);

  const [splits, setSplits] = useState<Split[]>([]);
  const [view, setView] = useState<BalanceView>("all");
  const isTripSettled = isPaid === isPaidString.paid;

  const getOpenSplits = useCallback(() => {
    if (!tripid || expenses?.length === 0) return;
    setIsFetching(true);
    try {
      const response = rollupOpenBalances(
        expenses,
        tripCurrency,
        isPaidTimestamp
      );
      const formattedSplits = [];
      for (let i = 0; i < response?.length; i++) {
        const split: Split = response[i];
        formattedSplits.push({
          userName: split.userName,
          whoPaid: split.whoPaid,
          amount: Number(split.amount).toFixed(2),
        });
      }
      setSplits(formattedSplits);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: i18n.t("error"),
        text2: i18n.t("fetchError"),
        visibilityTime: 2000,
      });
      safeLogError("Could not fetch splits from the web database! " + error);
    }
    setIsFetching(false);
  }, [isPaidTimestamp, tripCurrency, tripid, expenses]);

  const simpleSplits = useMemo(() => simplifySplits(splits), [splits]);
  /** Balance simplification is offered only when it changes the list. */
  const canSimplify = useMemo(
    () => splits.length > 0 && !areSplitListsEqual(splits, simpleSplits),
    [splits, simpleSplits]
  );
  const isSimplified = view === "simplified" && canSimplify;
  const shownSplits = isSimplified ? simpleSplits : splits;
  const hasOpenSplits = splits.length > 0;

  /** What the signed-in Traveller gets back and owes, added up from the rows shown. */
  const totals = useMemo(() => {
    let back = 0;
    let owe = 0;
    for (const split of shownSplits) {
      if (split.whoPaid === userName) back += Number(split.amount);
      if (split.userName === userName) owe += Number(split.amount);
    }
    return { back, owe };
  }, [shownSplits, userName]);

  // Pre-compute filtered expenses for each split to avoid O(N*M) filtering on every render
  const splitExpensesMap = useMemo(() => {
    const map = new Map<string, ExpenseData[]>();

    if (!shownSplits || shownSplits.length === 0) {
      return map;
    }

    // Create a key for each split and pre-filter expenses
    shownSplits.forEach((split) => {
      const key = `${split.userName}-${split.whoPaid}`;

      // Only compute if not already computed
      if (!map.has(key)) {
        const expensesList = expenses.filter((expense: ExpenseData) => {
          // Skip paid expenses
          if (
            getEffectivePaidBack(expense, isPaidTimestamp) === isPaidString.paid
          ) {
            return false;
          }

          const splitList = expense?.splitList;
          const splitListLength = splitList?.length;
          for (let i = 0; i < splitListLength; i++) {
            const expenseSplit = splitList[i];
            if (
              (expenseSplit.userName === split.userName &&
                expenseSplit.whoPaid === split.whoPaid) ||
              expenseSplit.userName === split.whoPaid ||
              expenseSplit.whoPaid === split.userName
            ) {
              return true;
            }
          }
          return false;
        });

        map.set(key, expensesList);
      }
    });

    return map;
  }, [shownSplits, expenses, isPaidTimestamp]);

  useEffect(() => {
    // isFetching intentionally omitted from deps — it's a re-entrancy guard,
    // not a trigger. Including it caused a fetch loop (true→false re-fired the effect).
    if (isFetching || !tripid) return;
    getOpenSplits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getOpenSplits, tripid]);

  const changeView = useCallback(
    (next: BalanceView) => {
      if (next === "all") {
        setView("all");
        return;
      }
      trackEvent(VexoEvents.SIMPLIFY_SPLITS_PRESSED, {
        splitsCount: splits?.length || 0,
      });
      if (simpleSplits.some((split) => split.whoPaid === "Error")) {
        Toast.show({
          type: "error",
          text1: i18n.t("couldNotSimplifySplits"),
          text2: i18n.t("somethingWentWrongSorry"),
          visibilityTime: 2000,
        });
        return;
      }
      setView("simplified");
    },
    [simpleSplits, splits?.length]
  );

  function errorHandler() {
    setError(null);
  }

  const settleSplitsHandler = useCallback(async () => {
    setIsFetching(true);
    try {
      const settledAt = Date.now();
      const historyEntry = buildSplitHistoryEntry({
        kind: "settlement",
        description: "",
        before: expenses,
        after: expenses,
        tripCurrency,
        isPaidTimestamp,
        afterIsPaidTimestamp: settledAt,
        author: { uid, userName },
        now: settledAt,
      });
      await fetchAndSettleCurrentTrip();
      if (historyEntry) {
        try {
          await appendSplitHistoryEntry(tripid, historyEntry);
        } catch (historyError) {
          // The Settlement itself is saved; a missing history row must not undo it.
          safeLogError(historyError, "SplitSummaryScreen.tsx", 0);
        }
      }
      setSplits([]);
      setView("all");
      Toast.show({
        type: "success",
        text1: i18n.t("toastSettleSuccessTitle"),
        text2: i18n.t("toastSettleSuccessMessage"),
        visibilityTime: 2000,
      });
      navigation.popToTop();
    } catch (error) {
      safeLogError(error, "SplitSummaryScreen.tsx", 224);
      Toast.show({
        type: "error",
        text1: i18n.t("toastSettleFailedTitle"),
        text2: i18n.t("toastSettleFailedMessage"),
        visibilityTime: 2000,
      });
    }
    setIsFetching(false);
  }, [
    fetchAndSettleCurrentTrip,
    navigation,
    expenses,
    tripCurrency,
    isPaidTimestamp,
    uid,
    userName,
    tripid,
  ]);

  const confirmSettle = useCallback(() => {
    Alert.alert(
      i18n.t("settleSplits"),
      i18n.t("sureSettleSplitsFullMessage"),
      [
        { text: i18n.t("cancel"), style: "cancel" },
        {
          text: i18n.t("confirmSettle"),
          onPress: async () => {
            trackEvent(VexoEvents.SETTLE_ALL_PRESSED, {
              splitsCount: shownSplits?.length || 0,
            });
            await settleSplitsHandler();
          },
        },
      ]
    );
  }, [settleSplitsHandler, shownSplits?.length]);

  const renderSplitItem = useCallback(
    ({ item, index }: { item: Split; index: number }) => {
      // Use pre-computed filtered expenses from memoized map instead of filtering on every render
      const key = `${item.userName}-${item.whoPaid}`;
      const expensesList = splitExpensesMap.get(key) || [];
      const amount = formatExpenseWithCurrency(
        Number(item.amount),
        tripCurrency
      );
      const userOwes = item.userName === userName;
      const userIsOwed = item.whoPaid === userName;

      return (
        <RowCard
          position={rowPosition(index, shownSplits.length)}
          separatorInset={14 + scaled(AVATAR_SIZE) + 12}
        >
          <Pressable
            testID={`split-balance-row-${item.userName}-${item.whoPaid}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.userName} ${i18n.t("owes")} ${
              item.whoPaid
            } ${amount}`}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.navigate("FilteredExpenses", {
                expenses: toExpenseNavigationDtos(expensesList),
                dayString: `${item.userName} ${i18n.t("owes")} ${
                  item.whoPaid
                } ${amount}`,
              });
            }}
            style={({ pressed }) => [styles.row, pressed && Pressed.dim]}
          >
            <Avatar
              name={item.userName}
              size={AVATAR_SIZE}
              filled={userOwes}
            />
            <View style={styles.rowText}>
              <Text style={styles.rowName} numberOfLines={1}>
                {item.userName}
              </Text>
              <Text style={styles.rowOwes} numberOfLines={1}>
                {i18n.t("owes")}{" "}
                <Text style={styles.rowCreditor}>{item.whoPaid}</Text>
              </Text>
            </View>
            <Text
              style={[
                styles.rowAmount,
                userOwes && styles.amountOwed,
                userIsOwed && styles.amountBack,
              ]}
              numberOfLines={1}
            >
              {amount}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={scaled(18)}
              color={Colors.ink4}
            />
          </Pressable>
        </RowCard>
      );
    },
    [tripCurrency, splitExpensesMap, navigation, shownSplits.length, userName]
  );

  if (error && !isFetching) {
    return <ErrorOverlay message={error} onConfirm={errorHandler} />;
  }

  // Phones on their side and iPads in landscape: totals left, Balances right.
  const twoColumns =
    layout.orientation === "landscape" && layout.breakpoint !== "narrow";

  // A settled Trip shows its totals only while something is open again.
  const totalsCard = isTripSettled && !hasOpenSplits ? null : (
    <View testID="split-summary-totals" style={[styles.card, styles.totals]}>
      <View style={styles.total}>
        <Text style={styles.totalLabel} numberOfLines={2}>
          {i18n.t("yourMoneyBack")}
        </Text>
        <Text
          testID="split-summary-total-back"
          style={[styles.totalAmount, totals.back > 0 && styles.amountBack]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatExpenseWithCurrency(totals.back, tripCurrency)}
        </Text>
      </View>
      <View style={styles.totalDivider} />
      <View style={styles.total}>
        <Text style={styles.totalLabel} numberOfLines={2}>
          {i18n.t("youStillOwe")}
        </Text>
        <Text
          testID="split-summary-total-owe"
          style={[styles.totalAmount, totals.owe > 0 && styles.amountOwed]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatExpenseWithCurrency(totals.owe, tripCurrency)}
        </Text>
      </View>
    </View>
  );

  const viewSwitch = canSimplify && (
    <View style={styles.viewSwitch}>
      <SegmentedControl
        testID="split-summary-view"
        options={[
          {
            value: "all",
            label: i18n.t("balancesViewAll"),
            testID: "split-summary-view-all",
          },
          {
            value: "simplified",
            label: i18n.t("balancesViewSimplified"),
            testID: "split-summary-simplify",
          },
        ]}
        value={isSimplified ? "simplified" : "all"}
        onChange={changeView}
      />
      <Text style={styles.helper}>{i18n.t("balanceSimplificationHelper")}</Text>
    </View>
  );

  const settleAction = hasOpenSplits && !isTripSettled && (
    <ActionRow
      testID="split-summary-settle"
      tier="primary"
      label={i18n.t("settleSplits")}
      hint={i18n.t("settlementHelper")}
      icon="checkmark-done-outline"
      showChevron={false}
      onPress={confirmSettle}
    />
  );

  const emptyList = isFetching ? null : isTripSettled ? (
    <EmptyState
      testID="split-summary-settled"
      icon="checkmark-done-outline"
      title={i18n.t("budgetSettledTitle")}
      text={i18n.t("budgetSettledText")}
    />
  ) : isSimplified ? (
    // Balances are open, but simplified nobody has to pay anybody.
    <EmptyState
      testID="split-summary-cancel-out"
      icon="swap-horizontal-outline"
      title={i18n.t("balancesCancelOutTitle")}
      text={i18n.t("balancesCancelOutText")}
    />
  ) : (
    <EmptyState
      testID="split-summary-empty"
      icon="checkmark-done-outline"
      title={i18n.t("noOpenSplits")}
    />
  );

  const balanceList = (
    <FlatList
      testID="split-summary-balance-list"
      style={styles.list}
      contentContainerStyle={{
        // with the free room under the fade of the pinned header
        paddingTop:
          (twoColumns ? 0 : layout.space(1)) + PINNED_HEADER_FADE_HEIGHT,
        paddingBottom: layout.space(5),
      }}
      data={shownSplits}
      keyExtractor={(item) => `${item.userName}-${item.whoPaid}`}
      ListHeaderComponent={
        twoColumns || (!totalsCard && !viewSwitch) ? null : (
          <View
            style={[
              styles.summary,
              { paddingHorizontal: gutter, gap: layout.space(3) },
            ]}
          >
            {totalsCard}
            {viewSwitch}
          </View>
        )
      }
      ListEmptyComponent={emptyList}
      renderItem={renderSplitItem}
      showsVerticalScrollIndicator={false}
    />
  );

  return (
    <TabPage layout={layout} testID="split-summary-page">
      <TabScreenHeader
        testID="split-summary-header"
        title={i18n.t("balancesTab")}
        metaLabel={tripHeaderName({ tripName, isImplicitDefault })}
        metaSlot={<MiniSyncIndicator isVisible={isFetching} />}
        trailing={
          <RoundIconButton
            testID="split-summary-history"
            icon="time-outline"
            accessibilityLabel={i18n.t("splitHistoryButton")}
            onPress={() => historyHostRef.current?.open()}
          />
        }
      />
      <View
        testID="split-summary-content-frame"
        style={[styles.contentFrame, twoColumns && styles.columns]}
      >
        {twoColumns ? (
          <>
            <ScrollView
              testID="split-summary-side-column"
              style={styles.sideColumn}
              contentContainerStyle={{
                paddingTop: PINNED_HEADER_FADE_HEIGHT,
                paddingLeft: gutter,
                paddingBottom: layout.space(5),
                gap: layout.space(3),
              }}
              showsVerticalScrollIndicator={false}
            >
              {totalsCard}
              {viewSwitch}
              {settleAction}
            </ScrollView>
            {balanceList}
          </>
        ) : (
          <>
            {balanceList}
            {!!settleAction && (
              <View
                testID="split-summary-footer"
                style={[
                  styles.footer,
                  {
                    paddingHorizontal: gutter,
                    paddingBottom: layout.space(2),
                  },
                ]}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={[withAlpha(Colors.canvas, 0), Colors.canvas]}
                  style={styles.footerFade}
                />
                {settleAction}
              </View>
            )}
          </>
        )}
      </View>
      <SplitHistoryHost ref={historyHostRef} tripid={tripid} />
    </TabPage>
  );
};

export default SplitSummaryScreen;

SplitSummaryScreen.propTypes = {
  route: PropTypes.object.isRequired,
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  /** Rows and cards bring the page gutter themselves. */
  contentFrame: {
    flex: 1,
  },
  columns: {
    flexDirection: "row",
  },
  sideColumn: {
    flexGrow: 0,
    width: SIDE_COLUMN_WIDTH,
  },
  list: {
    flex: 1,
  },
  summary: {
    paddingBottom: 16,
  },
  card: {
    ...cardStyle,
    borderRadius: Radius.xl,
  },
  totals: {
    flexDirection: "row",
    alignItems: "stretch",
    paddingVertical: 18,
  },
  total: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 20,
    gap: 4,
  },
  totalDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: Colors.line,
  },
  totalLabel: {
    ...Type.footnote,
    color: Colors.ink2,
  },
  totalAmount: {
    ...Type.title2,
    ...Type.numeric,
    color: Colors.ink3,
  },
  amountBack: {
    color: Colors.positive,
  },
  amountOwed: {
    color: Colors.negativeText,
  },
  viewSwitch: {
    gap: 8,
  },
  helper: {
    ...Type.footnote,
    color: Colors.ink3,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: scaled(64),
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 12,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    ...Type.calloutStrong,
  },
  rowOwes: {
    ...Type.footnote,
    color: Colors.ink2,
    marginTop: 1,
  },
  rowCreditor: {
    ...Type.footnoteStrong,
    color: Colors.ink,
  },
  rowAmount: {
    ...Type.calloutStrong,
    ...Type.numeric,
    flexShrink: 0,
  },
  footer: {
    backgroundColor: Colors.canvas,
  },
  /** Rows fade out above the button instead of being cut by it. */
  footerFade: {
    position: "absolute",
    left: 0,
    right: 0,
    top: -FOOTER_FADE,
    height: FOOTER_FADE,
  },
});
