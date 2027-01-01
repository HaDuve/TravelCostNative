/* eslint-disable react-hooks/exhaustive-deps */
import { Alert, Platform, StyleSheet, TouchableOpacity } from "react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

import { MemoizedExpenseItem } from "./ExpenseItem";
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { View } from "react-native";

import Swipeable from "react-native-gesture-handler/Swipeable";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ListLayoutAnimation } from "../../constants/styles";
import {
  Colors,
  Elevation,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import { fetchTripName } from "../../util/http";
import { TripContext } from "../../store/trip-context";
import { ExpensesContext } from "../../store/expenses-context";
import IconButton from "../UI/IconButton";
import ExpenseSwipeDeleteAction from "./ExpenseSwipeDeleteAction";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOutDown,
  FadeOutUp,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

import { i18n } from "../../i18n/i18n";
import { moveExpensesToTrip } from "../../util/move-expenses";
import { deleteAllExpensesByRangedId } from "../../util/expense";
import {
  collectUserDeleteTargets,
  deleteUserExpenses,
} from "../../util/user-delete-expense";
import PropTypes from "prop-types";
import { NetworkContext } from "../../store/network-context";
import { Toast } from "react-native-toast-message/lib/src/Toast";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { Text } from "react-native-paper";
import { formatExpenseWithCurrency } from "../../util/string";
import { isShadowExpense } from "./ExpenseListUtil";
import ExpenseListSectionHeader from "./ExpenseListSectionHeader";
import RowCard from "../UI/RowCard";
import IconChip from "../UI/IconChip";
import { categoryColor } from "../../util/category-color";
import { getCatSymbolMMKV } from "../../util/category";
import { useLayoutProfile } from "../../store/layout-context";
import {
  SCROLL_TO_TOP_AT_REST,
  scrollToTopAfter,
} from "../../util/scroll-to-top";
import { expenseListMetrics } from "../../styles/expense-list-row-layout-tokens";
import {
  ExpenseListEntry,
  expenseListItemLayouts,
  expenseRowPositions,
  formatExpenseTimeOfDay,
} from "../../util/expense-list-sections";
import { UserContext } from "../../store/user-context";
import { useSplitHistoryContext } from "../../hooks/useSplitHistoryContext";
import { useExpenseListEntries } from "../../hooks/useExpenseListEntries";
import * as Haptics from "expo-haptics";
import { toShortFormat } from "../../util/date";
import { toExpenseNavigationDtos } from "../../util/expense-navigation-dto";
import { DEVELOPER_MODE, MAX_EXPENSES_RENDER } from "../../confAppConstants";
import { TripAsObject } from "../../screens/TripSummaryScreen";
import { Pressable } from "react-native";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import { confirmDeleteExpense } from "../../util/confirm-delete-expense";
import { listEnterDelay } from "../../util/list-enter-delay";

/** Room under the last row, so it can scroll out from under the add button. */
const FOOTER_SPACE = 112;
const FOOTER_SPACE_DESKTOP = 48;
/** Between the bar for selected Expenses and the end of the list area. */
const SELECTION_BAR_GAP = 12;

/**
 * The Expense list of the Active trip: groups of Expenses under day, time of
 * day or month headers. A long press on a row, or `isSelecting`, starts the
 * selection of several Expenses. Their actions float in a bar over the end of
 * the list, where the add button was: nothing in the list moves.
 */
function ExpensesList({
  expenses,
  showSumForTravellerName,
  isFiltered,
  refreshControl,
  refreshing,
  header = undefined,
  isSelecting = undefined,
  onSelectingChange = undefined,
}) {
  // GLOBALS across all expenseItems
  let tripID = "";
  // let expenseCtx;
  let filtered = false;
  // let navigation;
  const row = useMemo(() => [], []);
  const prevOpenedRow = useRef(null);
  let travellerName = "";
  const navigation = useNavigation();

  const { isConnected, strongConnection } = useContext(NetworkContext);
  const isOnline = isConnected && strongConnection;
  const { tripid, tripName, tripCurrency } = useContext(TripContext);
  const { periodName } = useContext(UserContext);
  const expenseCtx = useContext(ExpensesContext);
  const splitHistory = useSplitHistoryContext();
  const userCtx = useContext(UserContext);
  tripID = tripid;
  travellerName = showSumForTravellerName;
  if (isFiltered) filtered = true;
  const multipleTripsInHistory =
    userCtx.tripHistory && userCtx.tripHistory.length > 1;

  // The screen can own the selection mode, to start it from its header.
  const [ownSelectable, setOwnSelectable] = useState(false);
  const selectable = isSelecting ?? ownSelectable;
  const setSelectable = useCallback(
    (next: boolean) => {
      setOwnSelectable(next);
      onSelectingChange?.(next);
    },
    [onSelectingChange]
  );
  const [selected, setSelected] = useState<string[]>([]);
  const flatListRef = useRef(null);
  // The way back to the top: see scrollToTopAfter. Only the moment it comes
  // or leaves is state, so the list is not drawn again with every move.
  const scrollToTopRef = useRef(SCROLL_TO_TOP_AT_REST);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const listScrollHandler = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollToTopRef.current = scrollToTopAfter(
        scrollToTopRef.current,
        event.nativeEvent.contentOffset.y
      );
      setShowScrollToTop(scrollToTopRef.current.shown);
    },
    []
  );
  // What stands above the first row (the budget card on Expenses).
  const [headerHeight, setHeaderHeight] = useState(0);

  // Long lists use cheap rows and cannot be selected.
  const canSelect = expenses?.length < MAX_EXPENSES_RENDER;

  const layout = useLayoutProfile();
  const metrics = useMemo(() => expenseListMetrics(layout), [layout]);
  const listEntries = useExpenseListEntries(expenses, periodName);
  const rowPositions = useMemo(
    () => expenseRowPositions(listEntries),
    [listEntries]
  );
  const listItemLayouts = useMemo(
    () =>
      expenseListItemLayouts(listEntries, {
        expenseRowHeight: metrics.rowOffset,
        headerHeight: metrics.headerHeight,
      }),
    [listEntries, metrics]
  );

  // Leaving the selection mode from outside drops what was selected.
  const wasSelectable = useRef(selectable);
  useEffect(() => {
    if (!selectable) setSelected((prev) => (prev.length ? [] : prev));
    if (wasSelectable.current === selectable) return;
    wasSelectable.current = selectable;
    trackEvent(VexoEvents.MULTI_SELECT_MODE_TOGGLED, { enabled: selectable });
  }, [selectable]);

  const forceCloseRow = useCallback(
    (index) => {
      try {
        row[index].close();
      } catch (error) {
      }
    },
    [row]
  );
  const closeRow = useCallback(
    (index) => {
      if (prevOpenedRow.current && prevOpenedRow.current !== row[index]) {
        prevOpenedRow.current.close();
      }
      prevOpenedRow.current = row[index];

      setTimeout(() => {
        forceCloseRow(index);
      }, 1500);
    },
    [forceCloseRow, row]
  );

  const renderRightActions = useCallback((progress, dragX, onClick) => {
    return <ExpenseSwipeDeleteAction onPress={onClick} />;
  }, []);
  const onClick = useCallback(({ item, index }, isOnline) => {
    const editedExpenseId = item.id;
    const uid = item.uid;
    async function deleteAllExpenses() {
      try {
        navigation?.popToTop();
        await deleteAllExpensesByRangedId(tripID, item, isOnline, expenseCtx, {
          history: splitHistory,
        });
      } catch (error) {
        console.error("❌ [EXPENSES LIST] Delete All Error:", error);
        Toast.show({
          text1: i18n.t("error"),
          text2: i18n.t("error2"),
          type: "error",
        });
      }
    }

    async function deleteExp() {
      try {
        navigation?.popToTop();
        await deleteUserExpenses({
          tripid: tripID,
          targets: [{ tripid: tripID, uid, id: editedExpenseId }],
          isOnline,
          expenseCtx,
          history: splitHistory,
        });
      } catch (error) {
        Toast.show({
          text1: i18n.t("error"),
          text2: i18n.t("error2"),
          type: "error",
        });
      }
    }

    confirmDeleteExpense({
      description: item.description,
      rangeId: item.rangeId,
      onDeleteOne: deleteExp,
      onDeleteRange: deleteAllExpenses,
      onCancel: () => forceCloseRow(index),
    });
  }, [tripID, expenseCtx, navigation, forceCloseRow, isOnline, splitHistory]);

  const renderExpenseItem = useCallback(
    (
      isOnline: boolean,
      selectable: boolean,
      selected: string[],
      selectItem: (id: string) => void,
      setSelectable: (selectable: boolean) => void,
      expensesLength: number,
      listItemData: { item: ExpenseListEntry; index: number }
    ) => {
      const entry = listItemData.item;
      if (entry.kind === "header")
        return (
          <ExpenseListSectionHeader
            label={entry.label}
            total={entry.total}
            currency={tripCurrency}
          />
        );
      const underDayHeader = entry.underDayHeader;
      const itemData = { item: entry.expense, index: listItemData.index };
      // blank rows that older lists were padded with
      if (isShadowExpense(itemData.item)) return null;
      const index = itemData.index;
      const position = rowPositions[index];
      const navigateToExpense = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.navigate("ManageExpense", {
          expenseId: itemData.item.id,
        });
      };
      if (expensesLength > MAX_EXPENSES_RENDER) {
        const cheapDateLine = underDayHeader
          ? formatExpenseTimeOfDay(itemData.item)
          : toShortFormat(itemData.item?.date);
        // a long list draws plain rows: no swipe, Nomads or flag
        return (
          <RowCard position={position}>
            <TouchableOpacity
              style={[styles.fastExpenseContainer, { height: metrics.rowHeight }]}
              onPress={() => navigateToExpense()}
            >
              <IconChip
                icon={getCatSymbolMMKV(itemData.item?.category)}
                color={categoryColor(itemData.item?.category)}
              />
              <View style={styles.fastExpenseMain}>
                <Text numberOfLines={1} style={styles.descriptionText}>
                  {itemData.item?.description}
                </Text>
                {/* no time line (Ranged expense day): the row centers the description */}
                {!!cheapDateLine && (
                  <Text testID="expense-item-date" style={styles.secondaryText}>
                    {cheapDateLine}
                  </Text>
                )}
              </View>
              <Text style={styles.fastExpenseText}>
                {formatExpenseWithCurrency(
                  itemData.item?.amount || 0,
                  itemData.item?.currency
                )}
              </Text>
            </TouchableOpacity>
          </RowCard>
        );
      }
      const expenseRow = (
        <MemoizedExpenseItem
          showSumForTravellerName={travellerName}
          filtered={filtered}
          setSelectable={setSelectable}
          selectItem={selectItem}
          isSelecting={selectable}
          isSelected={selectable && selected.includes(itemData.item.id)}
          underDayHeader={underDayHeader}
          {...itemData.item}
        />
      );
      if (Platform.OS === "android")
        return (
          <RowCard position={position}>
            <GestureHandlerRootView>
              <Swipeable
                enabled={!selectable}
                renderLeftActions={(progress, dragX) =>
                  renderRightActions(
                    progress,
                    dragX,
                    onClick.bind(this, itemData, isOnline)
                  )
                }
                onSwipeableOpen={closeRow.bind(this, index)}
                ref={(ref) => (row[index] = ref)}
                overshootFriction={8}
              >
                {expenseRow}
              </Swipeable>
            </GestureHandlerRootView>
          </RowCard>
        );
      //else platform ios
      return (
        <RowCard position={position}>
          <Swipeable
            enabled={!selectable}
            renderRightActions={(progress, dragX) =>
              renderRightActions(
                progress,
                dragX,
                onClick.bind(this, itemData, isOnline)
              )
            }
            onSwipeableOpen={closeRow.bind(this, index)}
            ref={(ref) => (row[index] = ref)}
            rightOpenValue={-100}
            disableLeftSwipe={true}
            overshootFriction={8}
          >
            {expenseRow}
          </Swipeable>
        </RowCard>
      );
    },
    [
      closeRow,
      travellerName,
      filtered,
      renderRightActions,
      onClick,
      row,
      tripCurrency,
      metrics,
      rowPositions,
    ]
  );

  const scrollToOffset = useCallback((offset: number, animated = true) => {
    flatListRef.current?.scrollToOffset({ offset, animated });
  }, []);
  const scrollToFirstRow = useCallback(() => {
    scrollToOffset(0);
  }, [scrollToOffset, expenses?.length]);
  const scrollToTopHandler = scrollToFirstRow;

  useEffect(() => {
    scrollToFirstRow();
  }, [scrollToFirstRow, periodName]);

  const selectItem = (item) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (selected.includes(item)) {
      setSelected(selected.filter((newItem) => newItem !== item));
      trackEvent(VexoEvents.EXPENSE_DESELECTED, {
        expenseId: item,
        totalSelected: selected.length - 1,
      });
    } else {
      setSelected([...selected, item]);
      trackEvent(VexoEvents.EXPENSE_SELECTED, {
        expenseId: item,
        totalSelected: selected.length + 1,
      });
    }
  };
  const selectAll = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const filteredExpenses = expenses.filter(
      (item) => !isShadowExpense(item)
    );
    requestAnimationFrame(() => {
      if (selected?.length === filteredExpenses?.length) {
        setSelected([]);
        trackEvent(VexoEvents.DESELECT_ALL_EXPENSES_PRESSED, {
          totalExpenses: filteredExpenses.length,
        });
      } else {
        setSelected(filteredExpenses.map((item) => item.id));
        trackEvent(VexoEvents.SELECT_ALL_EXPENSES_PRESSED, {
          totalExpenses: filteredExpenses.length,
        });
      }
    });
  }, [expenses?.length, selected?.length]);

  const finderWithExpenses = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (selected.length === 0) return;
    const finderExpenses = expenses.filter(
      (item) => selected.includes(item.id) && !isShadowExpense(item)
    );

    // Track filtered pie charts with selected expenses
    trackEvent(VexoEvents.FILTERED_PIE_CHARTS_WITH_SELECTED_PRESSED, {
      selectedCount: finderExpenses.length,
      periodName: periodName,
    });

    navigation.navigate("FilteredPieCharts", {
      expenses: toExpenseNavigationDtos(finderExpenses),
      dayString: i18n.t("selectedCount", { count: finderExpenses.length }),
      noList: true,
    });
  }, [expenses?.length, periodName, selected?.length]);

  const [allTrips, setAllTrips] = useState<TripAsObject[]>([]);
  useEffect(() => {
    async function asyncSetAllTrips() {
      if (!userCtx.tripHistory) return;
      const allTripsAsObjects: TripAsObject[] = [];

      for (let i = 0; i < userCtx.tripHistory.length; i++) {
        const tripid = userCtx.tripHistory[i];
        const tripName = await fetchTripName(tripid);
        allTripsAsObjects.push({
          tripid: tripid,
          tripname: tripName,
          selected: true,
        });
      }
      setAllTrips(allTripsAsObjects);
    }
    asyncSetAllTrips();
  }, [userCtx.tripHistory?.length]);

  const handleEditMultipleExpenses = useCallback(async () => {
    if (!selected || selected.length === 0) return;

    // Track edit multiple expenses
    trackEvent(VexoEvents.EDIT_MULTIPLE_EXPENSES_PRESSED, {
      selectedCount: selected.length,
    });

    if (selected.length === 1) {
      navigation.navigate("ManageExpense", { expenseId: selected[0] });
    }
    // else we have an array of expenseIds which we want to simultaneously edit
    // TODO: implement this in ManageMultipleExpenses.tsx and App.tsx
    // navigation.navigate("ManageMultipleExpenses", { multipleIds: selected });
  }, [selected.length]);

  const handleMoveToTripPress = useCallback(
    async (_tripid, _tripname) => {
      Toast.show({
        type: "loading",
        text1: `Moving ${selected?.length} expenses`,
        text2: `from ${tripName} to ${_tripname}!`,
        autoHide: false,
      });
      navigation?.popToTop();

      const { failed } = await moveExpensesToTrip({
        expenses: selected
          .map((id) => expenses.find((item) => item.id === id))
          .filter(Boolean),
        fromTripid: tripID,
        toTripid: _tripid,
        isOnline,
        expenseCtx,
        history: splitHistory,
      });
      Toast.hide();
      if (failed > 0) {
        Toast.show({
          text1: i18n.t("error"),
          text2: i18n.t("error2"),
          type: "error",
        });
      }
      setSelected([]);
      setSelectable(false);
    },
    [
      selected,
      expenses,
      tripID,
      tripName,
      isOnline,
      expenseCtx,
      splitHistory,
      navigation,
    ]
  );

  const moveSelectedToTrip = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (selected?.length === 0) return;

    // Track move multiple expenses
    trackEvent(VexoEvents.MOVE_MULTIPLE_EXPENSES_PRESSED, {
      selectedCount: selected.length,
      availableTrips: allTrips.length,
    });

    const buttonTripList = allTrips.map((trip) => {
      if (trip.tripid === tripID)
        return {
          text: i18n.t("cancel"),
          onPress: () => {
            return;
          },
          style: "cancel",
        };
      return {
        text: trip.tripname,
        onPress: handleMoveToTripPress.bind(this, trip.tripid, trip.tripname),
      };
    });
    // TODO: fix this for android, we cant seem to have multiple buttons in alert
    Alert.alert(
      i18n.t("selectionMoveTitle"),
      i18n.t("selectionMoveText", { count: selected.length }),
      [
        // add all the triplistbuttons
        ...buttonTripList,
      ]
    );
  }, [selected?.length, allTrips, tripID, handleMoveToTripPress]);

  const deleteSelected = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (selected?.length === 0) return;
    Alert.alert(
      i18n.t("selectionDeleteTitle"),
      i18n.t("selectionDeleteText", { count: selected.length }),
      [
        {
          text: i18n.t("cancel"),
          style: "cancel",
        },
        // The "Yes" button
        {
          text: i18n.t("delete"),
          style: "destructive",
          onPress: async () => {
            // Track delete multiple expenses
            trackEvent(VexoEvents.DELETE_MULTIPLE_EXPENSES_PRESSED, {
              selectedCount: selected.length,
            });
            try {
              const selectedIds = [...selected];
              navigation?.popToTop();
              setSelected([]);
              setSelectable(false);
              const targets = collectUserDeleteTargets(
                tripID,
                expenseCtx?.expenses ?? [],
                selectedIds,
              );
              await deleteUserExpenses({
                tripid: tripID,
                targets,
                isOnline,
                expenseCtx,
                history: splitHistory,
              });
            } catch (error) {
              Toast.show({
                text1: i18n.t("error"),
                text2: i18n.t("error2"),
                type: "error",
              });
            }
          },
        },
      ]
    );
  }, [expenses?.length, isOnline, selected?.length, tripID, splitHistory]);

  const leaveSelection = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    requestAnimationFrame(() => {
      setSelectable(false);
      setSelected([]);
    });
  }, [setSelectable]);

  const selectableCount = useMemo(
    () => expenses.filter((item) => !isShadowExpense(item)).length,
    [expenses, expenses?.length]
  );
  const allSelected = selected.length > 0 && selected.length === selectableCount;
  const actionColor = selected.length > 0 ? Colors.ink : Colors.ink4;

  // A screen that owns the selection mode has the way out in its header.
  const barOffersWayOut = isSelecting === undefined;
  const showsSelectionBar = selectable && canSelect;

  const selectionBarJSX = showsSelectionBar && (
    <Animated.View
      testID="expense-selection-bar"
      entering={FadeInDown.duration(160)}
      exiting={FadeOutDown.duration(120)}
      style={[
        styles.selectionBar,
        {
          minHeight: metrics.selectionBarHeight,
          left: metrics.paddingLeft,
          right: metrics.paddingRight,
          bottom: SELECTION_BAR_GAP,
        },
      ]}
    >
      {barOffersWayOut && (
        <IconButton
          icon="close"
          accessibilityLabel={i18n.t("done")}
          size={scaled(22)}
          color={Colors.ink}
          onPress={leaveSelection}
        />
      )}
      <Text
        testID="expense-selection-count"
        numberOfLines={1}
        style={[
          styles.selectionCount,
          !barOffersWayOut && styles.selectionCountLeading,
        ]}
      >
        {i18n.t("selectedCount", { count: selected.length })}
      </Text>
      {/* hide until production ready */}
      {DEVELOPER_MODE && (
        <IconButton
          icon="document-outline"
          size={scaled(22)}
          color={actionColor}
          onPress={handleEditMultipleExpenses}
        />
      )}
      {/* a box with a tick: the double tick stands for settling */}
      <IconButton
        icon={allSelected ? "checkbox" : "checkbox-outline"}
        accessibilityLabel={i18n.t(allSelected ? "deselectAll" : "selectAll")}
        size={scaled(22)}
        color={allSelected ? Colors.brand : Colors.ink}
        onPress={selectAll}
      />
      {!isFiltered && (
        <IconButton
          icon="pie-chart-outline"
          accessibilityLabel={i18n.t("showCharts")}
          size={scaled(22)}
          color={actionColor}
          onPress={finderWithExpenses}
        />
      )}
      {multipleTripsInHistory && (
        <IconButton
          icon="arrow-undo-outline"
          accessibilityLabel={i18n.t("moveToBudget")}
          size={scaled(22)}
          color={actionColor}
          onPress={moveSelectedToTrip}
        />
      )}
      <IconButton
        icon="trash-outline"
        accessibilityLabel={i18n.t("delete")}
        size={scaled(22)}
        color={selected.length > 0 ? Colors.negativeText : Colors.ink4}
        onPress={deleteSelected}
      />
    </Animated.View>
  );

  // read once: the list enters when it is first drawn
  const enterDelay = useMemo(() => (isFiltered ? 0 : listEnterDelay()), []);

  const listHeaderJSX = header ? (
    <View
      testID="expense-list-header"
      onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
    >
      {header}
    </View>
  ) : null;

  return (
    <Animated.View
      entering={FadeIn.delay(enterDelay).duration(
        isFiltered ? 0 : enterDelay > 0 ? 400 : 200
      )}
      style={styles.container}
    >
      <Animated.FlatList
        scrollEnabled={true}
        onScroll={listScrollHandler}
        scrollEventThrottle={32}
        refreshControl={refreshControl}
        refreshing={refreshing}
        data={listEntries}
        ref={flatListRef}
        layout={ListLayoutAnimation}
        showsVerticalScrollIndicator={false}
        renderItem={renderExpenseItem.bind(
          this,
          isOnline,
          selectable && canSelect,
          selected,
          selectItem,
          canSelect ? setSelectable : undefined,
          expenses?.length
        )}
        ListFooterComponent={
          <View
            testID="expense-list-footer-space"
            style={{
              // the last row scrolls out from under the bar as well
              height: Math.max(
                layout.isDesktop ? FOOTER_SPACE_DESKTOP : FOOTER_SPACE,
                showsSelectionBar
                  ? metrics.selectionBarHeight + 2 * SELECTION_BAR_GAP
                  : 0
              ),
            }}
          ></View>
        }
        ListHeaderComponent={listHeaderJSX}
        keyExtractor={(entry: ExpenseListEntry) => entry.key}
        getItemLayout={(data, index) => ({
          length: listItemLayouts[index]?.length ?? 0,
          offset: (listItemLayouts[index]?.offset ?? 0) + headerHeight,
          index,
        })}
        windowSize={8}
      />
      {showScrollToTop && (
        <Animated.View
          entering={FadeInUp.duration(250).easing(Easing.linear)}
          exiting={FadeOutUp.duration(200).easing(Easing.linear)}
          style={[styles.scrollToTopButton, shadowRegressionStyles.scrollToTopFab]}
        >
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.scrollToTopPressable,
              pressed && styles.scrollToTopPressed,
            ]}
            onPress={() => {
              scrollToTopHandler();
            }}
          >
            <Ionicons name="arrow-up" size={scaled(14)} color={Colors.brand} />
            <Text style={styles.scrollToTopText}>{i18n.t("scrollToTop")}</Text>
          </Pressable>
        </Animated.View>
      )}
      {selectionBarJSX}
    </Animated.View>
  );
}

export default ExpensesList;

ExpensesList.propTypes = {
  expenses: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      description: PropTypes.string,
      amount: PropTypes.number,
      date: PropTypes.instanceOf(Date),
      currency: PropTypes.string,
      category: PropTypes.string,
      uid: PropTypes.string,
    })
  ).isRequired,
  refreshControl: PropTypes.object,
  refreshing: PropTypes.bool,
  showSumForTravellerName: PropTypes.string,
  isFiltered: PropTypes.bool,
  /** Scrolls with the list, above the first group. */
  header: PropTypes.node,
  /** Set both to let the screen own the selection mode. */
  isSelecting: PropTypes.bool,
  onSelectingChange: PropTypes.func,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  selectionBar: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 6,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
    ...Elevation.raised,
  },
  selectionCount: {
    ...Type.subheadStrong,
    flex: 1,
    marginLeft: 2,
  },
  // without the X before it, the count keeps the bar's inner margin
  selectionCountLeading: {
    marginLeft: 10,
  },
  scrollToTopButton: {
    position: "absolute",
    top: 8,
    alignSelf: "center",
    borderRadius: Radius.pill,
  },
  scrollToTopPressable: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  scrollToTopPressed: {
    opacity: 0.6,
  },
  scrollToTopText: {
    ...Type.footnoteStrong,
    color: Colors.brand,
  },
  fastExpenseContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    backgroundColor: Colors.surface,
  },
  fastExpenseMain: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  fastExpenseText: {
    ...Type.calloutStrong,
    ...Type.numeric,
  },
  descriptionText: {
    ...Type.calloutStrong,
  },
  secondaryText: {
    ...Type.footnote,
    color: Colors.ink2,
  },
});
