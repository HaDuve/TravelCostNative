import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";
import React, { memo, useCallback, useContext, useMemo } from "react";
import { DateTime } from "luxon";
import * as Haptics from "expo-haptics";

import { Colors, scaled, Type } from "../../constants/theme";
import { isToday, toShortFormat } from "../../util/date";
import {
  findCategory,
  getCatSymbolMMKV,
  UNKNOWN_CATEGORY_ICON,
} from "../../util/category";
import { categoryColor } from "../../util/category-color";
import { TripContext } from "../../store/trip-context";
import { formatExpenseWithCurrency } from "../../util/string";
import { i18n } from "../../i18n/i18n";
import {
  formatExpenseTimeOfDay,
  formatRangedExpenseDateRange,
} from "../../util/expense-list-sections";
import { UserContext } from "../../store/user-context";
import ExpenseCountryFlag from "./ExpenseCountryFlag";
import { SettingsContext } from "../../store/settings-context";
import { ExpenseData } from "../../util/expense";
import { useLayoutProfile } from "../../store/layout-context";
import {
  expenseListRowLayoutTokens,
  type ExpenseListRowLayoutTokens,
} from "../../styles/expense-list-row-layout-tokens";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import Avatar from "../UI/Avatar";
import IconChip from "../UI/IconChip";

/** More Nomads than this share one "+2" mark. */
const MAX_AVATARS = 3;

type SplitShare = { userName: string; amount: number };

/**
 * Who shares the Expense, as initials: the Nomad who paid comes first and is
 * filled. A long list ends in "+2".
 */
function sharedBy(
  splitList: SplitShare[] | undefined,
  whoPaid: string,
): string[] {
  if (!splitList || splitList.length === 0) return whoPaid ? [whoPaid] : [];
  const names = [...splitList]
    .map((split) => split.userName)
    .sort((a, b) => {
      if (a === whoPaid) return -1;
      if (b === whoPaid) return 1;
      return a.localeCompare(b);
    });
  const hasShares = splitList.some((split) => split.amount !== 0);
  if (names.length > MAX_AVATARS && hasShares) {
    return [
      ...names.slice(0, MAX_AVATARS - 1),
      `+${names.length - (MAX_AVATARS - 1)}`,
    ];
  }
  return names;
}

function ExpenseItem(props): JSX.Element {
  const {
    showSumForTravellerName,
    onPressOverride,
    disableLongPressSelection,
    layoutVariant = "ledger",
    rowLayout: rowLayoutProp,
    underDayHeader = false,
    setSelectable,
    selectItem,
    isSelecting = false,
    isSelected = false,
  } = props;
  const {
    id,
    description,
    amount,
    category,
    country,
    whoPaid,
    currency,
    calcAmount,
    splitList,
    iconName,
    isSpecialExpense,
    rangeId,
    startDate,
    endDate,
  }: ExpenseData = props;
  let { date } = props;
  const navigation = useNavigation();
  const { tripCurrency } = useContext(TripContext);
  const { catIconNames } = useContext(UserContext);
  const rate = calcAmount / amount;

  const { calcTravellerSumString, travellerSumString } = useMemo(() => {
    if (
      !showSumForTravellerName ||
      typeof showSumForTravellerName !== "string" ||
      showSumForTravellerName.length < 1 ||
      !splitList ||
      splitList.length === 0
    ) {
      return { calcTravellerSumString: null, travellerSumString: null };
    }

    let tempCalcSum = 0;
    let tempSum = 0;
    splitList.forEach((split) => {
      if (split.userName === showSumForTravellerName) {
        tempCalcSum += Number(split.amount) * rate;
        tempSum += Number(split.amount);
      }
    });

    return {
      calcTravellerSumString: formatExpenseWithCurrency(
        tempCalcSum,
        tripCurrency,
      ),
      travellerSumString: formatExpenseWithCurrency(tempSum, currency),
    };
  }, [showSumForTravellerName, splitList, rate, tripCurrency, currency]);

  const calcAmountString =
    calcTravellerSumString ??
    formatExpenseWithCurrency(calcAmount, tripCurrency);
  const amountString =
    travellerSumString ?? formatExpenseWithCurrency(amount, currency);

  const catSymbol = useMemo(() => {
    const listed = findCategory(category, catIconNames)?.icon;
    if (listed) return listed;
    const symbol = getCatSymbolMMKV(category);
    // The category was deleted: keep the icon the Expense was saved with.
    return symbol === UNKNOWN_CATEGORY_ICON && iconName ? iconName : symbol;
  }, [category, catIconNames, iconName]);

  const sameCurrency = tripCurrency === currency;

  const { settings } = useContext(SettingsContext);
  const hideSpecial = settings.hideSpecialExpenses && isSpecialExpense;

  const openExpense = useCallback(() => {
    if (isSelecting && selectItem) {
      selectItem(id);
      return;
    }
    if (onPressOverride) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onPressOverride();
      return;
    }
    if (!id) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    trackEvent(VexoEvents.EXPENSE_ITEM_PRESSED, {
      expenseId: id,
      category: category,
      currency: currency,
      country: country,
    });

    navigation.navigate("ManageExpense", {
      expenseId: id,
    });
  }, [
    id,
    navigation,
    onPressOverride,
    category,
    currency,
    country,
    isSelecting,
    selectItem,
  ]);

  const layout = useLayoutProfile();
  const rowLayout: ExpenseListRowLayoutTokens =
    rowLayoutProp ?? expenseListRowLayoutTokens(layout, layoutVariant);

  const nomads = useMemo(
    () => sharedBy(splitList as SplitShare[] | undefined, whoPaid),
    [splitList, whoPaid],
  );

  if (typeof date === "string") date = new Date(date);
  let dateLine: string;
  if (rangeId) {
    // a Ranged expense day shows its range where the time would go
    dateLine = formatRangedExpenseDateRange({ rangeId, startDate, endDate });
  } else if (underDayHeader) {
    // a day header above the row already names the day
    dateLine = formatExpenseTimeOfDay({ date, rangeId });
  } else if (isToday(new Date(date))) {
    dateLine = `${i18n.t("today")} ${DateTime.fromJSDate(date).toFormat("HH:mm")}`;
  } else dateLine = toShortFormat(date);

  const showFlag = settings.showFlags && !!country;
  const showNomads = settings.showWhoPaid && nomads.length > 0;
  const hasSubLine = !!dateLine || showFlag || showNomads;

  return (
    <Pressable
      testID="expense-list-row-shell"
      accessibilityRole="button"
      accessibilityState={isSelecting ? { selected: isSelected } : undefined}
      onPress={openExpense}
      onLongPress={() => {
        if (disableLongPressSelection || setSelectable === undefined) return;
        setSelectable(true);
        if (selectItem) selectItem(id);
      }}
      style={({ pressed }) => [
        styles.row,
        rowLayout.rowShell,
        isSelecting && isSelected && styles.rowSelected,
        pressed && styles.rowPressed,
      ]}
    >
      {isSelecting ? (
        <View
          testID="expense-item-select-mark"
          style={[
            styles.selectMark,
            { width: scaled(rowLayout.chipSize), height: scaled(rowLayout.chipSize) },
          ]}
        >
          <Ionicons
            name={isSelected ? "checkmark-circle" : "ellipse-outline"}
            size={scaled(26)}
            color={isSelected ? Colors.brand : Colors.ink4}
          />
        </View>
      ) : (
        <IconChip
          icon={catSymbol}
          color={categoryColor(category)}
          size={rowLayout.chipSize}
          muted={hideSpecial}
        />
      )}
      <View
        testID="expense-item-description-column"
        style={[styles.main, !hasSubLine && styles.mainCentered]}
      >
        <Text
          testID="expense-item-description"
          maxFontSizeMultiplier={1.2}
          numberOfLines={rowLayout.descriptionLines}
          ellipsizeMode="tail"
          style={[styles.description, hideSpecial && styles.muted]}
        >
          {description}
        </Text>
        {hasSubLine && (
          <View style={styles.subLine}>
            {!!dateLine && (
              <Text
                testID="expense-item-date"
                maxFontSizeMultiplier={1.1}
                numberOfLines={1}
                style={[styles.secondaryText, hideSpecial && styles.muted]}
              >
                {dateLine}
              </Text>
            )}
            {showNomads && (
              <View testID="expense-item-travellers-slot" style={styles.nomads}>
                {nomads.map((name, index) => (
                  <Avatar
                    key={name}
                    testID="expense-item-traveller-avatar"
                    name={name}
                    size={18}
                    filled={name === whoPaid}
                    ringColor={Colors.surface}
                    style={index > 0 ? styles.nomadOverlap : undefined}
                  />
                ))}
              </View>
            )}
            {showFlag && (
              <ExpenseCountryFlag
                countryName={country}
                size={11}
                style={styles.flag}
                containerStyle={styles.flagSlot}
              />
            )}
          </View>
        )}
      </View>
      <View style={[styles.amountColumn, rowLayout.amountColumn]}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          maxFontSizeMultiplier={1.2}
          style={[styles.amountText, hideSpecial && styles.muted]}
        >
          {calcAmountString}
        </Text>
        {!sameCurrency && (
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.1}
            style={[styles.originalCurrencyText, hideSpecial && styles.muted]}
          >
            {amountString}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export const MemoizedExpenseItem = memo(ExpenseItem);
export default ExpenseItem;

ExpenseItem.propTypes = {
  id: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  amount: PropTypes.number.isRequired,
  date: PropTypes.object.isRequired,
  category: PropTypes.string.isRequired,
  country: PropTypes.string,
  whoPaid: PropTypes.string.isRequired,
  currency: PropTypes.string.isRequired,
  calcAmount: PropTypes.number.isRequired,
  splitList: PropTypes.array,
  iconName: PropTypes.string,
  showSumForTravellerName: PropTypes.string,
  filtered: PropTypes.bool,
  isSpecialExpense: PropTypes.bool,
  setSelectable: PropTypes.func,
  selectItem: PropTypes.func,
  /** The list is in selection mode: a tap selects instead of opening. */
  isSelecting: PropTypes.bool,
  isSelected: PropTypes.bool,
  onPressOverride: PropTypes.func,
  disableLongPressSelection: PropTypes.bool,
  layoutVariant: PropTypes.oneOf(["ledger", "templatePicker"]),
  rowLayout: PropTypes.object,
  underDayHeader: PropTypes.bool,
};

const styles = StyleSheet.create({
  row: {
    backgroundColor: Colors.surface,
  },
  rowSelected: {
    backgroundColor: Colors.tint,
  },
  rowPressed: {
    backgroundColor: Colors.sunken,
  },
  selectMark: {
    alignItems: "center",
    justifyContent: "center",
  },
  main: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    gap: 3,
  },
  mainCentered: {
    gap: 0,
  },
  description: {
    ...Type.calloutStrong,
  },
  subLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: scaled(18),
  },
  secondaryText: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink2,
    flexShrink: 1,
  },
  nomads: {
    flexDirection: "row",
    alignItems: "center",
  },
  nomadOverlap: {
    marginLeft: -5,
  },
  // A line around the flag: the white of a flag would be lost on the card.
  flagSlot: {
    borderRadius: 3,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
  },
  flag: {
    borderRadius: 2,
  },
  amountColumn: {
    justifyContent: "center",
    gap: 3,
  },
  amountText: {
    ...Type.calloutStrong,
    ...Type.numeric,
    textAlign: "right",
  },
  originalCurrencyText: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink3,
    textAlign: "right",
  },
  // still readable: a hidden Special expense is left out of sums, not of the list
  muted: {
    color: Colors.ink3,
  },
});
