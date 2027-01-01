import { DateTime } from "luxon";
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DatePickerModal from "../components/UI/DatePickerModal";
import { getFormattedDate, toShortFormat, toShortSpan } from "../util/date";
import { toExpenseNavigationDtos } from "../util/expense-navigation-dto";

import { i18n } from "../i18n/i18n";

import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import FinderResultsList from "../components/Finder/FinderResultsList";
import TabPage from "../components/layout/TabPage";
import TabScreenHeader from "../components/layout/TabScreenHeader";
import Autocomplete from "../components/UI/Autocomplete";
import { FormCard, FormRow } from "../components/UI/FormCard";
import {
  Colors,
  CONTROL_HEIGHT,
  Pressed,
  scaled,
  Type,
} from "../constants/theme";
import {
  asyncStoreGetItem,
  asyncStoreGetObject,
  asyncStoreSetItem,
  asyncStoreSetObject,
} from "../store/async-storage";
import { ExpensesContext } from "../store/expenses-context";
import { TripContext } from "../store/trip-context";
import { useLayoutProfile } from "../store/layout-context";
import { PINNED_HEADER_FADE_HEIGHT } from "../styles/trip-period-layout-tokens";
import { travellerUserNames } from "../util/normalize-travellers";
import { getCategoryLabel, getTripCategories } from "../util/category";
import safeLogError from "../util/error";
import { ExpenseData } from "../util/expense";
import { restingSearchSuggestions } from "../util/search-suggestions";
import { formatExpenseWithCurrency } from "../util/string";
import { tripHeaderName } from "../util/trip-display-name";
import { trackEvent } from "../util/vexo-tracking";
import { VexoEvents } from "../util/vexo-constants";

/** Width of the filters when the results stand beside them. */
const FILTER_COLUMN_WIDTH = 380;

const FinderScreen = () => {
  const navigation = useNavigation();
  const expCtx = useContext(ExpensesContext);
  const tripCtx = useContext(TripContext);
  const layout = useLayoutProfile();
  // Room for the results beside the filters instead of below them.
  const sideBySide = layout.hasSideColumn;
  const gutter = layout.space(3);

  const [checkedQuery, setCheckedQuery] = React.useState(false);
  const [checkedDate, setCheckedDate] = React.useState(false);

  const [showDatePickerRange, setShowDatePickerRange] = useState(false);
  const [startDate, setStartDate] = useState(getFormattedDate(DateTime.now()));
  const [endDate, setEndDate] = useState(getFormattedDate(DateTime.now()));
  const openDatePickerRange = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // A search field that kept the focus would bring the keyboard back over
    // the results once the calendar closes.
    Keyboard.dismiss();
    setShowDatePickerRange(true);
  };
  const onCancelRange = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(false);
  }, []);
  const onConfirmRange = useCallback(
    (output) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setShowDatePickerRange(false);
      // hotfixing datebug for asian countries
      const startDate = DateTime.fromJSDate(output.startDate).toJSDate();
      const endDate = DateTime.fromJSDate(output.endDate).toJSDate();
      const startDateFormat = getFormattedDate(startDate);
      const endDateFormat = getFormattedDate(endDate);
      setStartDate(startDateFormat);
      setEndDate(endDateFormat);
      setCheckedDate(true);
      // The first picked days switch the date filter on. Other days later don't.
      if (!checkedDate) {
        trackEvent(VexoEvents.DATE_FILTER_TOGGLED, { enabled: true });
      }

      const isRange = startDateFormat !== endDateFormat;
      trackEvent(VexoEvents.DATE_RANGE_SELECTOR_CHANGED, {
        startDate: startDateFormat,
        endDate: endDateFormat,
        isRange: isRange,
      });
    },
    [checkedDate],
  );
  const startDateStr = (startDate ?? "").toString();
  const endDateStr = (endDate ?? "").toString();
  const dateIsRanged = startDateStr.slice(0, 10) !== endDateStr.slice(0, 10);
  const [searchQuery, setSearchQuery] = React.useState("");

  const onChangeSearch = (query) => {
    setSearchQuery(query);
    setCheckedQuery(true);
    if (query === "") {
      setCheckedQuery(false);
    } else {
      // Track search input changes (debounced in real usage)
      trackEvent(VexoEvents.SEARCH_EXPENSES_INPUT_CHANGED, {
        queryLength: query.length,
      });
    }
  };

  const expenses = expCtx.expenses;
  const filteredExpenses = useMemo(() => {
    const categoryNames = new Map(
      getTripCategories().map((category) => [
        category.cat,
        getCategoryLabel(category).toLowerCase(),
      ]),
    );
    return expenses.filter((expense: ExpenseData) => {
      function isSearchFilter(_searchQuery: string) {
        // Days are compared, not times: the last day of a span counts
        // until midnight.
        const startDay = startDateStr.slice(0, 10);
        const endDay = endDateStr.slice(0, 10);
        const expenseDay = expense.startDate?.toString()?.slice(0, 10) ?? "";
        const expenseLocalDay =
          DateTime.fromJSDate(expense.date).toString()?.slice(0, 10) ?? "";
        const expenseDateIsInRange =
          !checkedDate ||
          (expenseDay >= startDay && expenseDay <= endDay) ||
          (expenseLocalDay >= startDay && expenseLocalDay <= endDay);
        const expenseDescriptionIsInSearchQuery = expense.description
          ?.toLowerCase()
          .includes(_searchQuery?.toLowerCase());
        const expenseCategoryIsInSearchQuery = expense.category
          ?.toLowerCase()
          .includes(_searchQuery?.toLowerCase());
        const expenseCategoryIsInSearchQuery2 = expense.categoryString
          ?.toLowerCase()
          .includes(_searchQuery?.toLowerCase());
        const expenseCategoryNameIsInSearchQuery = categoryNames
          .get(expense.category)
          ?.includes(_searchQuery?.toLowerCase());
        const expenseCurrencyIsInSearchQuery = expense.currency
          ?.toLowerCase()
          .includes(_searchQuery?.toLowerCase());
        const expenseCountryIsInSearchQuery = expense.country
          ?.toLowerCase()
          .includes(_searchQuery?.toLowerCase());
        const expenseTravellerIsInSearchQuery =
          // return true if _searchQuery?.toLowerCase() is in expense.splitList
          expense.splitList?.some((split) => {
            const travellerName = split.userName;
            return travellerName
              ?.toLowerCase()
              .includes(_searchQuery?.toLowerCase());
          });

        return (
          expenseDateIsInRange &&
          (!checkedQuery ||
            expenseDescriptionIsInSearchQuery ||
            expenseCategoryIsInSearchQuery ||
            expenseCategoryIsInSearchQuery2 ||
            expenseCategoryNameIsInSearchQuery ||
            expenseCurrencyIsInSearchQuery ||
            expenseCountryIsInSearchQuery ||
            expenseTravellerIsInSearchQuery)
        );
      }
      const searchQuerySplit = searchQuery?.toLowerCase().trim().split(" ");

      // we want to return a combined boolean value for all the filters
      // return isSearchFilter(searchQuerySplit[0]);
      let isFiltered = isSearchFilter(searchQuerySplit[0]);
      if (searchQuerySplit && searchQuerySplit.length > 1) {
        for (const query of searchQuerySplit) {
          if (!query || query.length < 1) continue;
          isFiltered = isFiltered && isSearchFilter(query);
        }
      }
      return isFiltered;
    });
  }, [
    expenses,
    checkedDate,
    startDateStr,
    endDateStr,
    searchQuery,
    checkedQuery,
  ]);

  const dateValue = !checkedDate
    ? i18n.t("finderAnyDate")
    : dateIsRanged && startDate && endDate
      ? toShortSpan(new Date(startDate), new Date(endDate))
      : startDate
        ? toShortFormat(new Date(startDate))
        : "";

  // What the charts are titled with: the search word and the days.
  const chartsTitle =
    [checkedQuery ? searchQuery.trim() : "", checkedDate ? dateValue : ""]
      .filter(Boolean)
      .join(", ") || i18n.t("allExpenses");

  const findPressedHandler = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    trackEvent(VexoEvents.FINDER_PRESSED);
    navigation.navigate("FilteredPieCharts", {
      expenses: toExpenseNavigationDtos(filteredExpenses),
      dayString: chartsTitle,
    });
  }, [navigation, filteredExpenses, chartsTitle]);

  const numberOfResults = filteredExpenses?.length;
  const foundResults = filteredExpenses?.length > 0 ? true : false;
  const sumOfResults = filteredExpenses?.reduce(
    (sum, expense) => sum + expense.calcAmount,
    0,
  );

  const [hasLoaded, setHasLoaded] = useState(false);
  // save all state variables into async storage
  useEffect(() => {
    const saveData = async () => {
      try {
        await asyncStoreSetObject("FINDER_checkedQuery", checkedQuery);
        await asyncStoreSetObject("FINDER_checkedDate", checkedDate);
        await asyncStoreSetItem("FINDER_startDate", startDate);
        await asyncStoreSetItem("FINDER_endDate", endDate);
        await asyncStoreSetItem("FINDER_searchQuery", searchQuery);
      } catch (error) {
        safeLogError(error);
      }
    };
    if (hasLoaded) saveData();
  }, [checkedQuery, checkedDate, startDate, endDate, searchQuery]);
  // load all state variables from async storage
  useEffect(() => {
    const loadData = async () => {
      try {
        const checkedQuery = await asyncStoreGetObject("FINDER_checkedQuery");
        const checkedDate = await asyncStoreGetObject("FINDER_checkedDate");
        const startDate = await asyncStoreGetItem("FINDER_startDate");
        const endDate = await asyncStoreGetItem("FINDER_endDate");
        const searchQuery = await asyncStoreGetItem("FINDER_searchQuery");
        // What stands in the search field always filters.
        if (checkedQuery || searchQuery) setCheckedQuery(!!searchQuery);
        // Days that did not filter are not picked up: while any date
        // counts, the calendar opens on today, not on the day of last time.
        if (checkedDate) {
          setCheckedDate(checkedDate);
          if (startDate) setStartDate(startDate);
          if (endDate) setEndDate(endDate);
        }
        if (searchQuery) setSearchQuery(searchQuery);
        setHasLoaded(true);
      } catch (error) {
        safeLogError(error);
        setHasLoaded(true);
      }
    };
    loadData();
  }, []);

  const last500Daysexpenses = useMemo(
    () =>
      expCtx.expenses.filter(
        (expense) =>
          expense.date > DateTime.now().minus({ days: 500 }).toJSDate(),
      ),
    [expCtx.expenses?.length],
  );
  // extract suggestions from all the descriptions of expense state into an array of strings
  const suggestionData: string[] = last500Daysexpenses.map(
    (expense) => expense.description,
  );
  const tripCategories = getTripCategories();
  const cats = tripCategories.map(getCategoryLabel);
  const travellerNames = travellerUserNames(tripCtx.travellers ?? []);

  // Before anything is typed, the chips offer searches worth one tap.
  const suggestions = searchQuery
    ? [...travellerNames, ...cats, ...suggestionData]
    : restingSearchSuggestions({
        travellerNames,
        expenses: last500Daysexpenses,
        categoryLabels: new Map(
          tripCategories.map((category) => [
            category.cat,
            getCategoryLabel(category),
          ]),
        ),
      });

  const resetDate = () => {
    if (checkedDate) {
      trackEvent(VexoEvents.DATE_FILTER_TOGGLED, { enabled: false });
    }
    setCheckedDate(false);
    setStartDate(getFormattedDate(DateTime.now()));
    setEndDate(getFormattedDate(DateTime.now()));
  };
  const clearDate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    resetDate();
  };
  const clearSearch = () => {
    setSearchQuery("");
    setCheckedQuery(false);
  };
  const clearFilters = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    clearSearch();
    resetDate();
  };
  const isFiltering = checkedQuery || checkedDate;

  const filters = (
    <View
      testID="finder-filters"
      style={[
        styles.filters,
        { paddingHorizontal: gutter, gap: layout.space(2) },
        sideBySide && styles.filtersColumn,
      ]}
    >
      <Autocomplete
        value={searchQuery}
        onChange={onChangeSearch}
        data={suggestions}
        showOnEmpty
        label={i18n.t("searchLabel")}
        placeholder={i18n.t("finderSearchPlaceholder")}
        leadingIcon="search"
        suggestionsAs="chips"
        // beside the results, the chips end at the column of the filters
        suggestionsClipped={sideBySide}
        onClear={clearSearch}
        clearLabel={i18n.t("reset")}
        hideLabel
      />
      <FormCard>
        <FormRow label={i18n.t("dateLabel")}>
          <View style={styles.dateRow}>
            <Pressable
              testID="finder-date-filter"
              accessibilityRole="button"
              accessibilityLabel={`${i18n.t("dateLabel")}, ${dateValue}`}
              onPress={openDatePickerRange}
              style={({ pressed }) => [
                styles.dateValue,
                pressed && Pressed.dim,
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[styles.dateText, !checkedDate && styles.dateAny]}
              >
                {dateValue}
              </Text>
              {!checkedDate && (
                <Ionicons
                  name="chevron-expand"
                  size={scaled(16)}
                  color={Colors.ink4}
                />
              )}
            </Pressable>
            {checkedDate && (
              <Pressable
                testID="finder-date-clear"
                accessibilityRole="button"
                accessibilityLabel={`${i18n.t("reset")}: ${i18n.t(
                  "dateLabel",
                )}`}
                hitSlop={10}
                onPress={clearDate}
                style={({ pressed }) => [
                  styles.dateClear,
                  pressed && Pressed.dim,
                ]}
              >
                <Ionicons
                  name="close-circle"
                  size={scaled(20)}
                  color={Colors.ink4}
                />
              </Pressable>
            )}
          </View>
        </FormRow>
      </FormCard>
      {/* Without results, the list below says so, with a way out. */}
      {foundResults && (
        <View style={styles.summary}>
          <Text testID="finder-results-sum" style={styles.summaryText}>
            {`${
              numberOfResults === 1
                ? i18n.t("finderResultOne")
                : i18n.t("finderResultCount", { count: numberOfResults })
            } · ${formatExpenseWithCurrency(
              sumOfResults,
              tripCtx.tripCurrency,
            )}`}
          </Text>
          <Pressable
            testID="finder-show-results"
            accessibilityRole="button"
            hitSlop={8}
            onPress={findPressedHandler}
            style={({ pressed }) => [styles.charts, pressed && Pressed.dim]}
          >
            <Ionicons
              name="pie-chart-outline"
              size={scaled(16)}
              color={Colors.brand2}
            />
            <Text style={styles.chartsText}>{i18n.t("charts")}</Text>
            <Ionicons
              name="chevron-forward"
              size={scaled(14)}
              color={Colors.brand2}
            />
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <TabPage layout={layout} testID="finder-page">
      <TabScreenHeader
        testID="finder-header"
        title={i18n.t("finderTab")}
        metaLabel={tripHeaderName(tripCtx)}
      />
      <View
        testID="finder-body"
        style={[styles.body, sideBySide && styles.bodySideBySide]}
      >
        {filters}
        <FinderResultsList
          expenses={filteredExpenses}
          isFiltering={isFiltering}
          onClearFilters={clearFilters}
          // beside the filters, the results stand below the header themselves
          topSpace={sideBySide ? PINNED_HEADER_FADE_HEIGHT : 0}
        />
      </View>
      <DatePickerModal
        showDatePickerRange={showDatePickerRange}
        startDate={startDate}
        endDate={endDate}
        onCancelRange={onCancelRange}
        onConfirmRange={onConfirmRange}
      />
    </TabPage>
  );
};

export default FinderScreen;

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  bodySideBySide: {
    flexDirection: "row",
  },
  filters: {
    // the suggestions of the search field open over the results
    zIndex: 2,
    // free room under the fade of the pinned header
    paddingTop: PINNED_HEADER_FADE_HEIGHT,
    paddingBottom: 8,
  },
  filtersColumn: {
    width: FILTER_COLUMN_WIDTH,
    paddingRight: 0,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: CONTROL_HEIGHT,
    // "Date" is short in every language, and a span of days is long
    paddingLeft: "30%",
  },
  dateValue: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 8,
    paddingRight: 12,
  },
  dateText: {
    ...Type.callout,
    ...Type.numeric,
    flex: 1,
    textAlign: "right",
  },
  dateAny: {
    color: Colors.ink3,
  },
  dateClear: {
    alignSelf: "stretch",
    justifyContent: "center",
    paddingRight: 12,
  },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 32,
    paddingHorizontal: 4,
  },
  summaryText: {
    ...Type.footnoteStrong,
    ...Type.numeric,
    color: Colors.ink2,
    flexShrink: 1,
  },
  charts: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  chartsText: {
    ...Type.footnoteStrong,
    color: Colors.brand2,
  },
});
