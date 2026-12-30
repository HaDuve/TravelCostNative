import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import type { OwnNumber } from "../../util/premium-moments";

const LABEL_KEYS = {
  expenses: "paywallOwnExpenses",
  days: "paywallOwnDays",
  countries: "paywallOwnCountries",
  currencies: "paywallOwnCurrencies",
} as const;

type OwnNumbersProps = {
  tripName: string;
  numbers: OwnNumber[];
};

/** What someone has already tracked, in place of the line under the headline. */
const OwnNumbers = ({ tripName, numbers }: OwnNumbersProps) => {
  const layout = useLayoutProfile();
  return (
    <View testID="paywall-own-numbers" style={{ gap: layout.space(1) }}>
      <Text style={[styles.intro, { fontSize: layout.type(16) }]}>
        {i18n.t("paywallOwnIntro", { name: tripName || i18n.t("yourBudget") })}
      </Text>
      <View style={styles.numbers}>
        {numbers.map(({ key, value }) => (
          <View key={key} accessible style={styles.number}>
            <Text style={[styles.value, { fontSize: layout.type(24) }]}>
              {value}
            </Text>
            <Text style={[styles.label, { fontSize: layout.type(13) }]}>
              {i18n.t(LABEL_KEYS[key])}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export default OwnNumbers;

const styles = StyleSheet.create({
  intro: {
    color: GlobalStyles.colors.textColor,
    textAlign: "center",
  },
  numbers: {
    flexDirection: "row",
  },
  number: {
    alignItems: "center",
    flex: 1,
  },
  value: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "800",
  },
  label: {
    color: GlobalStyles.colors.textColor,
  },
});
