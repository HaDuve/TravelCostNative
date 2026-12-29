import { DateTime } from "luxon";
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform, StyleSheet, Text, View, ScrollView } from "react-native";
import DatePickerContainer from "../components/UI/DatePickerContainer";
import DatePickerModal from "../components/UI/DatePickerModal";
import { getFormattedDate } from "../util/date";
import { toExpenseNavigationDtos } from "../util/expense-navigation-dto";

import { i18n } from "../i18n/i18n";

import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { Toast } from "react-native-toast-message/lib/src/Toast";
import FinderFilterRow from "../components/Finder/FinderFilterRow";
import FinderResultsList from "../components/Finder/FinderResultsList";
import Autocomplete from "../components/UI/Autocomplete";
import { finderFilterRowStyles } from "../styles/finder-filter-row-styles";
import ActionRow from "../components/UI/ActionRow";
import { GlobalStyles } from "../constants/styles";
import {
  asyncStoreGetItem,
  asyncStoreGetObject,
  asyncStoreSetItem,
  asyncStoreSetObject,
} from "../store/async-storage";
import { ExpensesContext } from "../store/expenses-context";
import { TripContext } from "../store/trip-context";
import { useLayoutProfile } from "../store/layout-context";
import { travellerUserNames } from "../util/normalize-travellers";
import { getCategoryLabel, getTripCategories } from "../util/category";
import safeLogError from "../util/error";
import { ExpenseData } from "../util/expense";
import { formatExpenseWithCurrency } from "../util/string";
import { constantScale, dynamicScale } from "../util/scalingUtil";
import { trackEvent } from "../util/vexo-tracking";
import { VexoEvents } from "../util/vexo-constants";

const FinderScreen = () => {
  const navigation = useNavigation();
  const expCtx = useContext(ExpensesContext);
  const tripCtx = useContext(TripContext);
  const { isDesktop, hasSideColumn: showsResults } = useLayoutProfile();

  const [checkedQuery, setCheckedQuery] = React.useState(false);
  const [checkedDate, setCheckedDate] = React.useState(false);

  const [showDatePickerRange, setShowDatePickerRange] = useState(false);
  const [startDate, setStartDate] = useState(getFormattedDate(DateTime.now()));
  const [endDate, setEndDate] = useState(getFormattedDate(DateTime.now()));
  const openDatePickerRange = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(true);
  };
  const onCancelRange = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(false);
  }, []);
  const onConfirmRange = useCallback((output) => {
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

    const isRange = startDateFormat !== endDateFormat;
    trackEvent(VexoEvents.DATE_RANGE_SELECTOR_CHANGED, {
      startDate: startDateFormat,
      endDate: endDateFormat,
      isRange: isRange,
    });
  }, []);
  const datepickerJSX = DatePickerModal({
    showDatePickerRange,
    onCancelRange,
    onConfirmRange,
  });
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
  const filteredExpenses = useMemo(
    () => {
      const categoryNames = new Map(
        getTripCategories().map((category) => [
          category.cat,
          getCategoryLabel(category).toLowerCase(),
        ])
      );
      return expenses.filter((expense: ExpenseData) => {
        function isSearchFilter(_searchQuery: string) {
          const expenseDate = expense.startDate;
          const expenseDateIsSameDay =
            !checkedDate ||
            (expenseDate?.toString()?.slice(0, 10) ?? "") ===
              startDateStr.slice(0, 10) ||
            (DateTime.fromJSDate(expense.date).toString()?.slice(0, 10) ??
              "") === startDateStr.slice(0, 10);
          const expenseDateIsInRange =
            expenseDateIsSameDay ||
            (expenseDate >= startDate && expenseDate <= endDate) ||
            (DateTime.fromJSDate(expense.date).toString() >= startDate &&
              DateTime.fromJSDate(expense.date).toString() <= endDate);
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
    },
    [
      expenses.length,
      checkedDate,
      startDate,
      endDate,
      searchQuery,
      checkedQuery,
    ]
  );

  const queryString = checkedQuery ? searchQuery : "";
  const dateString = checkedDate
    ? DateTime.fromISO(startDate).toLocaleString() +
      " - " +
      DateTime.fromISO(endDate).toLocaleString()
    : "";
  const allEpensesQueryString =
    queryString === "" && dateString === ""
      ? i18n.t("allExpenses")
      : "";

  const findPressedHandler = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    trackEvent(VexoEvents.FINDER_PRESSED);
    navigation.navigate("FilteredPieCharts", {
      expenses: toExpenseNavigationDtos(filteredExpenses),
      dayString: allEpensesQueryString + queryString + " " + dateString,
    });
  }, [
    navigation,
    filteredExpenses,
    allEpensesQueryString,
    queryString,
    dateString,
  ]);

  const numberOfResults = filteredExpenses?.length;
  const foundResults = filteredExpenses?.length > 0 ? true : false;
  const sumOfResults = filteredExpenses?.reduce(
    (sum, expense) => sum + expense.calcAmount,
    0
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
        if (checkedQuery) setCheckedQuery(checkedQuery);
        if (checkedDate) setCheckedDate(checkedDate);
        if (startDate) setStartDate(startDate);
        if (endDate) setEndDate(endDate);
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
          expense.date > DateTime.now().minus({ days: 500 }).toJSDate()
      ),
    [expCtx.expenses?.length]
  );
  // extract suggestions from all the descriptions of expense state into an array of strings
  const suggestionData: string[] = last500Daysexpenses.map(
    (expense) => expense.description
  );
  const cats = getTripCategories().map(getCategoryLabel);
  const travellerNames = travellerUserNames(tripCtx.travellers ?? []);

  const suggestions = searchQuery
    ? [...travellerNames, ...cats, ...suggestionData]
    : [
        ...travellerNames.slice(0, 1),
        ...cats.slice(0, 1),
        ...suggestionData.slice(0, 1),
      ];

  return (
    <>
      {datepickerJSX}
      <View style={[styles.container, isDesktop && styles.desktopContainer]}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={isDesktop && styles.desktopFilters}
          contentContainerStyle={[
            styles.cardContainer,
            isDesktop && styles.desktopCard,
          ]}
        >
          <Text style={styles.titleText}>{i18n.t("finderTitle")}</Text>
          <View>
            <FinderFilterRow
              testID="finder-search-filter"
              rowStyle={finderFilterRowStyles.searchRow}
              checked={checkedQuery}
              showClear={checkedQuery}
              onToggleChecked={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const newValue = !checkedQuery;
                setCheckedQuery(newValue);
                trackEvent(VexoEvents.SEARCH_QUERY_CHECKBOX_TOGGLED, {
                  enabled: newValue,
                });
              }}
              onClear={() => {
                setSearchQuery("");
                setCheckedQuery(false);
              }}
            >
              <Autocomplete
                value={searchQuery}
                onChange={onChangeSearch}
                data={suggestions}
                showOnEmpty
                label={i18n.t("searchLabel")}
                containerStyle={styles.autocompleteInFilterRow}
                style={styles.autoCompleteStyle}
              />
            </FinderFilterRow>
            <FinderFilterRow
              testID="finder-date-filter"
              rowStyle={finderFilterRowStyles.dateRow}
              checked={checkedDate}
              showClear={checkedDate}
              onToggleChecked={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const newValue = !checkedDate;
                setCheckedDate(newValue);
                trackEvent(VexoEvents.DATE_FILTER_TOGGLED, {
                  enabled: newValue,
                });
              }}
              onClear={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setCheckedDate(false);
                setStartDate(getFormattedDate(DateTime.now()));
                setEndDate(getFormattedDate(DateTime.now()));
              }}
            >
              {DatePickerContainer({
                openDatePickerRange,
                startDate,
                endDate,
                dateIsRanged,
                narrow: true,
                containerStyle: styles.finderDatePickerContainer,
              })}
            </FinderFilterRow>
            {!!(queryString || dateString) && (
              <Text testID="finder-query" style={styles.queryText}>
                {i18n.t("finding")}: {queryString} {dateString}
              </Text>
            )}
          </View>
          <View style={styles.buttonContainer}>
            {foundResults && (
              <Text testID="finder-results-sum" style={styles.queryText}>
                {showsResults &&
                  `${numberOfResults} ${i18n.t("showXResults2")} · `}
                {i18n.t("resultsSum")}:{" "}
                {formatExpenseWithCurrency(sumOfResults, tripCtx.tripCurrency)}
              </Text>
            )}
            {!showsResults && (
              <ActionRow
                testID="finder-show-results"
                style={styles.findButton}
                tier="primary"
                icon="search-outline"
                showChevron={false}
                label={
                  foundResults
                    ? `${i18n.t("showXResults1")} ${numberOfResults} ${i18n.t(
                        "showXResults2"
                      )}`
                    : i18n.t("noResults")
                }
                onPress={findPressedHandler}
              />
            )}
          </View>
        </ScrollView>
        {showsResults && <FinderResultsList expenses={filteredExpenses} />}
      </View>
      {/* <BlurPremium /> */}
    </>
  );
};

export default FinderScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  cardContainer: {
    flex: 1,
    margin: dynamicScale(20),
    backgroundColor: GlobalStyles.colors.backgroundColorLight,
    borderRadius: dynamicScale(20, false, 0.5),
    padding: dynamicScale(20),
    ...GlobalStyles.wideStrongShadow,
    // android styles
    ...Platform.select({
      android: {
        elevation: 10,
        shadowColor: "rgba(0, 0, 0, 1)",
        marginHorizontal: dynamicScale(12, false, 0.5),
        marginBottom: dynamicScale(20, false, 0.5),
        marginTop: dynamicScale(8, false, 0.5),
        overflow: "visible",
      },
    }),
  },
  desktopContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 24,
    padding: 24,
  },
  desktopFilters: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 380,
  },
  desktopCard: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "auto",
    margin: 0,
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    minHeight: dynamicScale(90, true),
  },
  finderDatePickerContainer: {
    marginTop: 0,
    marginRight: 0,
    marginLeft: 0,
    paddingBottom: 0,
  },
  titleText: {
    fontSize: dynamicScale(32, false, 0.5),
    fontWeight: "bold",
    paddingBottom: dynamicScale(12, true),
    color: GlobalStyles.colors.textColor,
    // center
    textAlign: "center",
    margin: dynamicScale(8, false, 2),
  },
  queryText: {
    fontSize: constantScale(14, 0.5),
    marginTop: dynamicScale(32, true, 0.5),
    marginBottom: dynamicScale(18, true),
    textAlign: "center",
    fontWeight: "200",
    fontStyle: "italic",
  },
  findButton: {
    alignSelf: "stretch",
  },
  autocompleteInFilterRow: {
    alignSelf: "stretch",
    overflow: "visible",
  },
  autoCompleteStyle: {
    fontSize: dynamicScale(16, false, 0.4),
    paddingVertical: dynamicScale(2, false, 2),
    paddingHorizontal: dynamicScale(2),
    backgroundColor: GlobalStyles.colors.backgroundColorLight,
    borderRadius: dynamicScale(8, false, 0.3),
  },
  buttonContainer: {
    marginTop: "auto",
    paddingTop: dynamicScale(20, true),
    marginBottom: dynamicScale(20, true),
  },
});
