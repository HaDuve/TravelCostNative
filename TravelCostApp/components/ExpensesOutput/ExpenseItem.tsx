import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  FlatList,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import PropTypes from "prop-types";

import { GlobalStyles } from "../../constants/styles";
import { isToday, toShortFormat } from "../../util/date";
import { Ionicons } from "@expo/vector-icons";
import { Category, getCatSymbolMMKV } from "../../util/category";
import { useContext, useCallback, useState, useMemo, memo } from "react";
import { TripContext } from "../../store/trip-context";
import { formatExpenseWithCurrency } from "../../util/string";
import React from "react";

import { i18n } from "../../i18n/i18n";
import { DateTime } from "luxon";
import {
  formatExpenseTimeOfDay,
  formatRangedExpenseDateRange,
} from "../../util/expense-list-sections";
import { UserContext } from "../../store/user-context";
import ExpenseCountryFlag from "./ExpenseCountryFlag";
import { SettingsContext } from "../../store/settings-context";
import { useEffect } from "react";
import * as Haptics from "expo-haptics";
import { ExpenseData } from "../../util/expense";
import { useRef } from "react";
import { constantScale, dynamicScale } from "../../util/scalingUtil";
import { useLayoutProfile } from "../../store/layout-context";
import {
  expenseListRowLayoutTokens,
  type ExpenseListRowLayoutTokens,
} from "../../styles/expense-list-row-layout-tokens";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";

const IconSize = dynamicScale(28, false, 0.5);

function ExpenseItem(props): JSX.Element {
  const {
    showSumForTravellerName,
    filtered,
    onPressOverride,
    disableLongPressSelection,
    layoutVariant = "ledger",
    rowLayout: rowLayoutProp,
    underDayHeader = false,
  } = props;
  const isTemplatePickerRow = layoutVariant === "templatePicker";
  const { setSelectable, selectItem } = props;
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
  const { periodName, catIconNames } = useContext(UserContext);
  const rate = calcAmount / amount;
  // const { orientation, width, height } = useContext(OrientationContext);
  //   orientation,
  //   width,
  //   height,
  //   "const100:",
  //   constantScale(100, 0.5).toFixed(2),
  //   "dynamic100:",
  //   dynamicScale(100, true, 0.5).toFixed(2)
  // );

  const calculateSumForTraveller = useCallback(() => {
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

    const calcTravellerSumString = formatExpenseWithCurrency(
      tempCalcSum,
      tripCurrency
    );
    const travellerSumString = formatExpenseWithCurrency(tempSum, currency);

    return { calcTravellerSumString, travellerSumString };
  }, [showSumForTravellerName, splitList, rate, tripCurrency, currency]);

  const { calcTravellerSumString, travellerSumString } = useMemo(
    calculateSumForTraveller,
    [calculateSumForTraveller]
  );
  const calcAmountString =
    calcTravellerSumString ??
    formatExpenseWithCurrency(calcAmount, tripCurrency);

  const amountString =
    travellerSumString ?? formatExpenseWithCurrency(amount, currency);

  const [catSymbol, setCatSymbol] = useState(iconName ? iconName : "");
  useEffect(() => {
    async function setCatSymbolAsync() {
      const listOfCats = catIconNames;
      if (listOfCats) {
        const cat: Category = listOfCats.find(({ cat }) => cat === category);
        if (cat?.icon) {
          setCatSymbol(cat.icon);
          return;
        }
      }
      const storedIcon = getCatSymbolMMKV(category);
      setCatSymbol(storedIcon);
    }
    setCatSymbolAsync();
    // need to disable eslint because of array in deps => rerender every tick problem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const sameCurrency = tripCurrency === currency;

  const { settings } = useContext(SettingsContext);
  const settingShowFlags = settings.showFlags;
  const settingShowWhoPaid = settings.showWhoPaid;
  const settingHideSpecialExpenses = settings.hideSpecialExpenses;
  const hideSpecial = settingHideSpecialExpenses && isSpecialExpense;

  const navigateToExpense = useCallback(async () => {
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

    // Track expense item press
    trackEvent(VexoEvents.EXPENSE_ITEM_PRESSED, {
      expenseId: id,
      category: category,
      currency: currency,
      country: country,
    });

    navigation.navigate("ManageExpense", {
      expenseId: id,
    });
  }, [id, navigation, onPressOverride, category, currency, country]);
  const originalCurrencyJSX = useMemo(
    () =>
      !sameCurrency ? (
        <>
          <Text
            style={[
              styles.originalCurrencyText,
              hideSpecial && {
                color: GlobalStyles.colors.textHidden,
              },
            ]}
          >
            {amountString}
          </Text>
        </>
      ) : (
        <></>
      ),
    [sameCurrency, amountString, hideSpecial]
  );

  const splitListHasNonZeroEntries = splitList?.some(
    (item) => item.amount !== 0
  );
  const islongListOrNull =
    splitList && splitList?.length > 3 && splitListHasNonZeroEntries
      ? splitList.slice(0, 2)
      : null;
  const longList = islongListOrNull ? [...islongListOrNull] : null;
  longList?.push({ userName: `+${splitList?.length - 2}`, amount: 0 });

  const layout = useLayoutProfile();
  const rowLayout: ExpenseListRowLayoutTokens =
    rowLayoutProp ?? expenseListRowLayoutTokens(layout, layoutVariant);
  const { travellerSlot, centeredSlot } = rowLayout;

  const sharedList = useCallback(
    () =>
      splitList && splitList?.length > 0 ? (
        <View style={{ overflow: "visible" }}>
          <FlatList
            scrollEnabled={false}
            data={
              longList
                ? longList.sort((a, b) => {
                    // if username === + put last
                    if (a.userName === "+") return 1;
                    if (b.userName === "+") return -1;
                    // put the whopaid user first, then alphabetically
                    if (a.userName === whoPaid) return -1;
                    if (b.userName === whoPaid) return 1;
                    return a.userName.localeCompare(b.userName);
                  })
                : splitList.sort((a, b) => {
                    // if username === + put last
                    if (a.userName === "+") return 1;
                    if (b.userName === "+") return -1;
                    // put the whopaid user first, then alphabetically
                    if (a.userName === whoPaid) return -1;
                    if (b.userName === whoPaid) return 1;
                    return a.userName.localeCompare(b.userName);
                  })
            }
            horizontal={true}
            renderItem={({ item }) => {
              // if username == whopaid set color to primary
              const userPaid = item.userName === whoPaid;
              return (
                <View
                  testID="expense-item-traveller-avatar"
                  style={[
                    styles.avatar,
                    { marginBottom: dynamicScale(16, true) },
                    travellerSlot && styles.avatarInSlot,
                    userPaid && styles.avatarPaid,
                  ]}
                >
                  <Text style={styles.avatarText}>
                    {item.userName.slice(0, 1)}
                  </Text>
                </View>
              );
            }}
            contentContainerStyle={[
              styles.avatarContainer,
              travellerSlot,
              isTemplatePickerRow && styles.avatarContainerTemplatePicker,
            ]}
            keyExtractor={(item) => {
              return item.userName;
            }}
          ></FlatList>
        </View>
      ) : (
        <View
          style={[
            styles.avatarContainer,
            travellerSlot,
            isTemplatePickerRow && styles.avatarContainerTemplatePicker,
          ]}
        >
          <View
            testID="expense-item-traveller-avatar"
            style={[styles.avatar, styles.avatarPaid]}
          >
            <Text style={styles.avatarText}>{whoPaid?.slice(0, 1)}</Text>
          </View>
        </View>
      ),
    [
      isTemplatePickerRow,
      longList?.length,
      splitList?.length,
      travellerSlot?.width,
      whoPaid,
    ]
  );

  if (typeof date === "string") date = new Date(date);
  const dateString = useRef("");
  // if date is today, show "Today" instead of date
  // if periodName is "today" dont show "today"
  const todayString = useCallback(
    () => (periodName === "day" ? "" : `${i18n.t("today")} `),
    [periodName]
  );

  const configureDateString = useCallback(() => {
    dateString.current = date ? date : "no date";
    const hourAndMinuteString = DateTime.fromJSDate(date).toFormat("HH:mm");
    if (rangeId) {
      // a Ranged expense day shows its range where the time would go
      dateString.current = formatRangedExpenseDateRange({
        rangeId,
        startDate,
        endDate,
      });
    } else if (underDayHeader) {
      // a day header above the row already names the day
      dateString.current = formatExpenseTimeOfDay({ date, rangeId });
    } else if (isToday(new Date(date)) && !rangeId) {
      // a Ranged expense day only carries the time the Ranged expense was
      // created at, so it keeps its short date below
      dateString.current = `${todayString()}${hourAndMinuteString}`;
    } else dateString.current = toShortFormat(date);
  }, [date, rangeId, startDate, endDate, todayString, underDayHeader]);
  configureDateString();

  // if (!id) return <></>;
  return (
    <View style={hideSpecial && { opacity: 0.75 }}>
      <Pressable
        onPress={navigateToExpense}
        onLongPress={() => {
          if (disableLongPressSelection || setSelectable === undefined) return;
          setSelectable(true);
          if (selectItem) {
            selectItem(id);
          }
        }}
        style={({ pressed }) => pressed && GlobalStyles.pressed}
      >
        <View
          testID="expense-list-row-shell"
          style={[
            styles.expenseItem,
            {
              paddingLeft: dynamicScale(16),
              ...Platform.select({
                ios: {
                  paddingVertical: dynamicScale(8, true),
                },
                android: {
                  paddingVertical: dynamicScale(6, true),
                },
              }),
            },
            rowLayout.rowShell,
            isTemplatePickerRow && styles.expenseItemTemplatePicker,
          ]}
        >
          <View
            style={[
              styles.iconContainer,
              { height: constantScale(44, 0.5) },
              centeredSlot,
            ]}
          >
            <Ionicons
              name={catSymbol}
              size={IconSize}
              color={
                hideSpecial
                  ? GlobalStyles.colors.textHidden
                  : GlobalStyles.colors.textColor
              }
            />
          </View>
          <View
            testID="expense-item-description-column"
            style={[
              styles.leftItem,
              // no time line (Ranged expense day): center the description
              (!dateString.current || centeredSlot) && styles.leftItemCentered,
              centeredSlot,
              isTemplatePickerRow && styles.leftItemTemplatePicker,
            ]}
          >
            <Text
              testID="expense-item-description"
              maxFontSizeMultiplier={1.2}
              numberOfLines={isTemplatePickerRow ? 2 : 1}
              ellipsizeMode={isTemplatePickerRow ? undefined : "tail"}
              style={[
                styles.textBase,
                styles.description,
                isTemplatePickerRow && styles.descriptionTemplatePicker,
                hideSpecial && { color: GlobalStyles.colors.textHidden },
              ]}
            >
              {description}
            </Text>
            {!!dateString.current && (
              <Text
                testID="expense-item-date"
                maxFontSizeMultiplier={1}
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[
                  styles.textBase,
                  styles.secondaryText,
                  hideSpecial && { color: GlobalStyles.colors.textHidden },
                ]}
              >
                {dateString.current}
              </Text>
            )}
          </View>
          {settingShowFlags && (
            <View
              testID={
                isTemplatePickerRow ? "expense-item-flag-slot" : undefined
              }
              style={[
                styles.countryFlag,
                centeredSlot,
                isTemplatePickerRow && styles.countryFlagTemplatePicker,
              ]}
            >
              <ExpenseCountryFlag
                countryName={country}
                style={GlobalStyles.countryFlagStyle}
                containerStyle={[
                  styles.countryFlagContainer,
                  rowLayout.flagSlot,
                  isTemplatePickerRow && styles.countryFlagContainerTemplatePicker,
                ]}
              />
            </View>
          )}
          {settingShowWhoPaid && (
            <View
              testID={
                isTemplatePickerRow ? "expense-item-travellers-slot" : undefined
              }
              style={[
                isTemplatePickerRow && styles.travellerListTemplatePicker,
              ]}
            >
              {sharedList()}
            </View>
          )}
          <View
            style={[
              styles.amountContainer,
              rowLayout.amountColumn,
              isTemplatePickerRow && styles.amountContainerTemplatePicker,
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.amountText,
                hideSpecial && {
                  color: GlobalStyles.colors.errorHidden,
                },
              ]}
            >
              {calcAmountString}
            </Text>
            {originalCurrencyJSX}
          </View>
        </View>
      </Pressable>
    </View>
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
  onPressOverride: PropTypes.func,
  disableLongPressSelection: PropTypes.bool,
  layoutVariant: PropTypes.oneOf(["ledger", "templatePicker"]),
  rowLayout: PropTypes.object,
  underDayHeader: PropTypes.bool,
};

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.75,
  },
  expenseItem: {
    borderColor: "black",
    paddingRight: 0,
    marginLeft: 0,
    backgroundColor: GlobalStyles.colors.backgroundColor,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  expenseItemTemplatePicker: {
    paddingVertical: dynamicScale(10, true),
    width: "100%",
  },
  textBase: {
    marginTop: dynamicScale(2, true),
    marginLeft: dynamicScale(4),
    color: GlobalStyles.colors.textColor,
  },
  description: {
    fontStyle: "italic",
    fontWeight: "300",
    fontSize: dynamicScale(15, false, 0.5),
    zIndex: 2,
  },
  secondaryText: {
    color: GlobalStyles.colors.gray700,
    fontSize: dynamicScale(13, false, 0.5),
    zIndex: 1,
  },
  iconContainer: {
    marginTop: dynamicScale(4, true),
    marginRight: dynamicScale(8),
    marginLeft: 0,
  },
  leftItem: {
    flex: 1,
    paddingRight: dynamicScale(10),
    height: constantScale(40, 0.5),
    alignContent: "flex-start",
    justifyContent: "flex-start",
    alignItems: "flex-start",
  },
  leftItemCentered: {
    justifyContent: "center",
  },
  leftItemTemplatePicker: {
    flexGrow: 2,
    flexShrink: 0,
    flexBasis: "30%",
    minWidth: "30%",
    height: undefined,
    minHeight: constantScale(44, 0.5),
  },
  descriptionTemplatePicker: {
    flexShrink: 0,
    alignSelf: "stretch",
  },
  countryFlagTemplatePicker: {
    flexShrink: 1,
    flexGrow: 0,
    minWidth: 0,
    overflow: "hidden",
  },
  countryFlagContainerTemplatePicker: {
    width: undefined,
    maxWidth: constantScale(50),
    flexShrink: 1,
  },
  travellerListTemplatePicker: {
    flexShrink: 1,
    flexGrow: 0,
    minWidth: 0,
    overflow: "hidden",
  },
  avatarContainerTemplatePicker: {
    width: undefined,
    maxWidth: constantScale(55),
    flexShrink: 1,
  },
  amountContainer: {
    paddingHorizontal: dynamicScale(4),
    paddingVertical: 0,
    backgroundColor: GlobalStyles.colors.backgroundColor,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 4,
    width: constantScale(150, 0.5),
    height: constantScale(40, 0.5),
  },
  amountContainerTemplatePicker: {
    flexShrink: 0,
    width: constantScale(108, 0.5),
    minHeight: constantScale(40, 0.5),
    height: undefined,
  },
  amountText: {
    textAlign: "center",
    fontSize: dynamicScale(20, false, 0.5),
    fontWeight: "300",
    color: GlobalStyles.colors.error300,
  },

  originalCurrencyText: {
    fontSize: dynamicScale(12, false, 0.5),
    textAlign: "center",
    fontWeight: "300",
  },
  countryFlagContainer: {
    marginRight: dynamicScale(4),
    height: constantScale(40),
    width: constantScale(50),
  },
  countryFlag: {
    marginTop: dynamicScale(3, true),
    // marginRight: 12,
  },
  avatarContainer: {
    padding: dynamicScale(4),
    paddingRight: dynamicScale(10),
    // center items left
    flexDirection: "row",
    height: constantScale(30, 1),
    width: constantScale(55),
  },
  avatar: {
    marginRight: dynamicScale(-6),
    height: constantScale(20, 0.5),
    width: constantScale(20, 0.5),
    borderRadius: 60,
    borderWidth: dynamicScale(1, false, 0.5),
    borderColor: GlobalStyles.colors.primaryGrayed,
    backgroundColor: GlobalStyles.colors.gray500,
    alignItems: "center",
    justifyContent: "center",
    ...GlobalStyles.shadow,
    ...Platform.select({
      android: {
        minHeight: constantScale(20, 0.5),
        minWidth: constantScale(20, 0.5),
      },
    }),
  },
  // room for the shadow, which the avatar list would cut off
  avatarInSlot: {
    marginVertical: 4,
    marginBottom: 4,
  },
  avatarPaid: {
    // borderWidth: 2,
    borderColor: GlobalStyles.colors.primary700,
  },
  avatarText: {
    fontSize: dynamicScale(14, false, 0.5),
    fontWeight: "bold",
    color: GlobalStyles.colors.primary700,
  },
});
