import React, { useContext, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { DateTime } from "luxon";

import { MAX_TRIPS_NONPREMIUM } from "../../../confAppConstants";
import { GlobalStyles } from "../../../constants/styles";
import { useLayoutProfile } from "../../../store/layout-context";
import { UserContext } from "../../../store/user-context";
import {
  createCategoryListStore,
  defaultTripCategoryList,
} from "../../../util/category-list";
import { _toDayMonthString } from "../../../util/dateTime";
import { IDEA_TEXT } from "../../../util/premium-ideas";

/** Idea 7: for someone whose Premium ended, what is still theirs instead of the usual headline. */
const WelcomeBackPitch = ({ endedOn }: { endedOn: DateTime }) => {
  const layout = useLayoutProfile();
  const { tripHistory } = useContext(UserContext);
  const ownCategories = useMemo(() => {
    const defaults = new Set(defaultTripCategoryList().map(({ cat }) => cat));
    const own = createCategoryListStore().getCached() ?? [];
    return own.filter(({ cat }) => !defaults.has(cat)).length;
  }, []);
  const budgets = tripHistory?.length ?? 0;
  const kept = [
    ownCategories > 0 && IDEA_TEXT.backCategories(ownCategories),
    budgets > MAX_TRIPS_NONPREMIUM && IDEA_TEXT.backBudgets(budgets),
  ].filter(Boolean);

  return (
    <View testID="idea-welcome-back" style={{ gap: layout.space(1) }}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: layout.type(28) }]}
      >
        {IDEA_TEXT.backTitle}
      </Text>
      <Text style={[styles.text, { fontSize: layout.type(16) }]}>
        {kept.length > 0
          ? IDEA_TEXT.backText(_toDayMonthString(endedOn))
          : IDEA_TEXT.backText(_toDayMonthString(endedOn)).split(".")[0] + "."}
      </Text>
      <View style={[styles.kept, { gap: layout.space(3) }]}>
        {kept.map((line) => (
          <View key={String(line)} style={styles.keptItem}>
            <Ionicons
              name="checkmark"
              size={layout.type(18)}
              color={GlobalStyles.colors.primary700}
            />
            <Text style={[styles.keptText, { fontSize: layout.type(16) }]}>
              {line}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export default WelcomeBackPitch;

const styles = StyleSheet.create({
  title: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "800",
    textAlign: "center",
  },
  text: {
    color: GlobalStyles.colors.textColor,
    textAlign: "center",
  },
  kept: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  keptItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  keptText: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "700",
  },
});
