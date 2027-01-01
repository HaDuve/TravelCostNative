import React, { useContext, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { DateTime } from "luxon";

import { MAX_TRIPS_NONPREMIUM } from "../../confAppConstants";
import { Colors, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { UserContext } from "../../store/user-context";
import {
  createCategoryListStore,
  ownCategories,
} from "../../util/category-list";
import { _toDayMonthString } from "../../util/dateTime";

/** For someone whose Premium ended: when, and what they made with it that is still here. */
const WelcomeBack = ({ endedOn }: { endedOn: DateTime }) => {
  const layout = useLayoutProfile();
  const { tripHistory } = useContext(UserContext);
  const categories = useMemo(
    () => ownCategories(createCategoryListStore().getCached() ?? []).length,
    [],
  );
  const budgets = tripHistory?.length ?? 0;
  const kept = [
    categories > 0 && i18n.t("paywallBackCategories", { count: categories }),
    budgets > MAX_TRIPS_NONPREMIUM &&
      i18n.t("paywallBackBudgets", { count: budgets }),
  ].filter(Boolean);

  return (
    <View testID="paywall-welcome-back" style={{ gap: layout.space(1) }}>
      <Text style={styles.text}>
        {[
          i18n.t("paywallBackEnded", { date: _toDayMonthString(endedOn) }),
          kept.length > 0 && i18n.t("paywallBackKept"),
        ]
          .filter(Boolean)
          .join(" ")}
      </Text>
      {kept.length > 0 ? (
        <Text style={[styles.text, styles.kept]}>{kept.join("   ")}</Text>
      ) : null}
    </View>
  );
};

export default WelcomeBack;

const styles = StyleSheet.create({
  text: {
    ...Type.callout,
    color: Colors.ink2,
    textAlign: "center",
  },
  kept: {
    color: Colors.brand,
    fontWeight: "600",
  },
});
