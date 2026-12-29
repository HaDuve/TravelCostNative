import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";

import React, { useCallback, useContext, useMemo } from "react";
import CategoryProgressBar from "./CategoryProgressBar";
import { CatColors, GlobalStyles } from "../../../constants/styles";
import CategoryChart from "../../ExpensesOverview/CategoryChart";
import Animated, { Layout } from "react-native-reanimated";


import { getCatLocalized } from "../../../util/category";
import PropTypes from "prop-types";
import { ExpenseData, getExpensesSum } from "../../../util/expense";
import { toExpenseNavigationDtos } from "../../../util/expense-navigation-dto";
import ExpenseCountryFlag from "../ExpenseCountryFlag";
import { shadowRegressionStyles } from "../../../styles/shadow-regression-styles";
import BlurPremium from "../../Premium/BlurPremium";
import { processTitleStringFilteredPiecharts } from "../../../util/string";
import { TripContext } from "../../../store/trip-context";
import { dynamicScale } from "../../../util/scalingUtil";
import { OrientationContext } from "../../../store/orientation-context";
import { useEmptyPeriodText } from "../../../hooks/useEmptyPeriodText";
import { useLayoutProfile } from "../../../store/layout-context";
import { usesLandscapeStatisticsRow } from "../../../util/layout";
import { statisticsCardTokens } from "../../../styles/statistics-card-tokens";

const ExpenseCountries = ({
  expenses,
  periodName,
  navigation,
  forcePortraitFormat = false,
  refreshControl,
}) => {
  const layoutAnim = useMemo(
    () => Layout.damping(50).stiffness(300).overshootClamping(0.8),
    []
  );
  const { tripCurrency } = useContext(TripContext);
  const { isPortrait } = useContext(OrientationContext);
  const layout = useLayoutProfile();
  const emptyText = useEmptyPeriodText();
  const useRowFormat =
    usesLandscapeStatisticsRow(layout, isPortrait) && !forcePortraitFormat;
  const fallbackCountry = "Worldwide / Unknown";
  const totalSum = useMemo(
    () => (expenses ? getExpensesSum(expenses) : 0),
    [expenses]
  );

  const { catSumCat, dataList } = useMemo(() => {
    if (!expenses || expenses.length === 0) {
      return { catSumCat: [], dataList: [] };
    }

    const countryMap = new Map<string, ExpenseData[]>();
    expenses.forEach((expense: ExpenseData) => {
      let countryName = expense.country?.trim();
      if (!countryName || !countryName.trim()) countryName = fallbackCountry;
      const existing = countryMap.get(countryName);
      if (existing) {
        existing.push(expense);
      } else {
        countryMap.set(countryName, [expense]);
      }
    });

    const catSumCat = Array.from(countryMap.entries()).map(
      ([country, catExpenses]) => ({
        cat: country,
        sumCat: getExpensesSum(catExpenses),
        color: "",
        catExpenses,
      })
    );

    catSumCat.sort((a, b) => b.sumCat - a.sumCat);

    const colorlist = CatColors;
    const dataList = catSumCat.map((item, index) => {
      const color = colorlist[index % colorlist.length];
      item.color = color;
      return { x: item.cat, y: item.sumCat, color };
    });

    return { catSumCat, dataList };
  }, [expenses, fallbackCountry]);

  const renderItem = useCallback((itemData) => {
    const country = itemData.item.cat;
    const newPeriodName = processTitleStringFilteredPiecharts(
      periodName,
      tripCurrency,
      itemData
    );
    const countryFlag = (
      <ExpenseCountryFlag
        countryName={country}
        style={GlobalStyles.countryFlagStyle}
        containerStyle={styles.countryFlagContainerStyle}
      ></ExpenseCountryFlag>
    );
    return (
      <Pressable
        style={({ pressed }) => [
          styles.categoryCard,
          statisticsCardTokens(layout)?.categoryCard,
          pressed && GlobalStyles.pressedWithShadow,
        ]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          navigation.navigate("FilteredExpenses", {
            expenses: toExpenseNavigationDtos(itemData.item.catExpenses),
            dayString: getCatLocalized(itemData.item.cat) + " " + newPeriodName,
          });
        }}
      >
        <CategoryProgressBar
          color={itemData.item.color}
          cat={itemData.item.cat}
          totalCost={totalSum}
          catCost={itemData.item.sumCat}
          iconOverride={"globe-outline"}
          iconJSXOverride={country == fallbackCountry ? null : countryFlag}
        />
      </Pressable>
    );
  }, [fallbackCountry, layout, navigation, periodName, totalSum, tripCurrency]);

  if (!expenses)
    return (
      <View style={styles.container}>
        <Text>{emptyText}</Text>
      </View>
    );

  return (
    <Animated.View style={styles.container}>
      {useRowFormat && <CategoryChart inputData={dataList}></CategoryChart>}
      <Animated.FlatList
        itemLayoutAnimation={layoutAnim}
        data={catSumCat}
        renderItem={renderItem}
        keyExtractor={(item) => item.cat}
        refreshControl={refreshControl}
        ListHeaderComponent={
          !useRowFormat ? (
            <CategoryChart inputData={dataList}></CategoryChart>
          ) : (
            <View style={{ height: dynamicScale(100, true) }}></View>
          )
        }
        ListFooterComponent={
          <View style={{ height: dynamicScale(100, true) }}></View>
        }
        ListEmptyComponent={
          <View style={styles.fallbackTextContainer}>
            <Text>{emptyText}</Text>
          </View>
        }
      />
      {/* <BlurPremium /> */}
    </Animated.View>
  );
};

export default ExpenseCountries;

ExpenseCountries.propTypes = {
  expenses: PropTypes.array,
  periodName: PropTypes.string,
  navigation: PropTypes.object,
  forcePortraitFormat: PropTypes.bool,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "row",
  },
  fallbackTextContainer: {
    flex: 1,
    padding: dynamicScale(24),
    marginTop: dynamicScale(-150, true),
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryCard: {
    paddingBottom: dynamicScale(12, true),
    ...shadowRegressionStyles.statisticsPieCategoryCard,
  },
  countryFlagContainerStyle: {
    marginBottom: dynamicScale(3, true),
  },
});
