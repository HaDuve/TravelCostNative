import React, { StyleSheet, Text, View } from "react-native";
import * as Progress from "react-native-progress";
import { GlobalStyles } from "../../../constants/styles";
import { Ionicons } from "@expo/vector-icons";
import {
  findCategory,
  getCatLocalized,
  getCatSymbolMMKV,
} from "../../../util/category";
import { useContext } from "react";
import { TripContext } from "../../../store/trip-context";
import { formatExpenseWithCurrency } from "../../../util/string";
import Animated, { ZoomIn } from "react-native-reanimated";
import PropTypes from "prop-types";
import { useEffect } from "react";
import { useState } from "react";
import { UserContext } from "../../../store/user-context";
import { constantScale, dynamicScale } from "../../../util/scalingUtil";
import { OrientationContext } from "../../../store/orientation-context";
import { useLayoutProfile } from "../../../store/layout-context";

const CategoryProgressBar = ({
  cat,
  color,
  totalCost,
  catCost,
  iconOverride,
  iconJSXOverride,
}) => {
  const tripCtx = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const budgetProgress = (catCost / totalCost) * 1;
  const { isPortrait } = useContext(OrientationContext);
  const { breakpoint, isDesktop } = useLayoutProfile();
  const fillsCard = breakpoint !== "narrow";
  const [catSymbol, setCatSymbol] = useState(null);
  useEffect(() => {
    async function setCatSymbolAsync() {
      const listOfCats = userCtx.catIconNames;
      if (listOfCats) {
        const categoryObj = findCategory(cat, listOfCats);
        if (categoryObj?.icon) {
          setCatSymbol(categoryObj.icon);
          return;
        }
      }
      const newCatSymbol = getCatSymbolMMKV(cat);
      setCatSymbol(newCatSymbol);
      !!iconOverride && setCatSymbol(iconOverride);
    }
    setCatSymbolAsync();
  }, [cat, iconOverride, userCtx.catIconNames]);

  const budgetColor = color;
  const unfilledColor = GlobalStyles.colors.gray500Accent;

  const userCurrency = tripCtx.tripCurrency;
  const catCostString = formatExpenseWithCurrency(catCost, userCurrency);

  if (Number.isNaN(budgetProgress)) {
    console.error("NaN budgetProgress passed to CategoryProgressBar");
    return <></>;
  }
  // null: as wide as the card
  const barWidth = fillsCard
    ? null
    : isPortrait
      ? dynamicScale(292, false, 0.96)
      : dynamicScale(300, false, 0.3);
  return (
    <Animated.View entering={ZoomIn} style={styles.container}>
      <View
        testID="category-title-row"
        style={[
          styles.titleRow,
          isDesktop && styles.titleRowWide,
          // Without a width the row shrinks and the amount sticks to the name
          barWidth != null && { width: barWidth },
        ]}
      >
        {iconJSXOverride ?? (
          <Ionicons
            name={catSymbol}
            size={dynamicScale(30, false, 0.5)}
            color={color}
          />
        )}
        <Text
          style={[
            styles.sum,
            { color: budgetColor, marginLeft: dynamicScale(8) },
            isDesktop && styles.nameDesktop,
          ]}
          numberOfLines={isDesktop ? 1 : undefined}
        >
          {getCatLocalized(cat)}
        </Text>
        {!isDesktop && <View style={{ flex: 1 }}></View>}
        <Text
          style={[
            styles.sum,
            { color: GlobalStyles.colors.error300 },
            isDesktop && styles.sumDesktop,
          ]}
        >
          {catCostString}
        </Text>
      </View>
      <Progress.Bar
        color={budgetColor}
        unfilledColor={unfilledColor}
        borderWidth={0}
        borderRadius={dynamicScale(8)}
        progress={budgetProgress}
        height={constantScale(14, 0.5)}
        width={barWidth}
        style={fillsCard && { alignSelf: "stretch" }}
      />
    </Animated.View>
  );
};

export default CategoryProgressBar;

CategoryProgressBar.propTypes = {
  cat: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  totalCost: PropTypes.number.isRequired,
  catCost: PropTypes.number.isRequired,
  iconOverride: PropTypes.string,
  iconJSXOverride: PropTypes.element,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: dynamicScale(8),
    paddingBottom: dynamicScale(4, true),
    marginLeft: dynamicScale(8),
    marginRight: dynamicScale(10),
    borderRadius: dynamicScale(6, false, 0.5),
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  titleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    marginBottom: dynamicScale(4, true),
  },
  titleRowWide: {
    alignSelf: "stretch",
  },
  // a column of a desktop window can be as narrow as a phone
  sumDesktop: {
    fontSize: 20,
  },
  nameDesktop: {
    flex: 1,
    fontSize: 20,
    marginRight: 8,
  },
  period: {
    fontSize: dynamicScale(12, false, 0.5),
    color: GlobalStyles.colors.primary500,
  },
  sum: {
    fontSize: dynamicScale(22, false, 0.5),
    fontWeight: "300",
    color: GlobalStyles.colors.primary500,
  },
});
