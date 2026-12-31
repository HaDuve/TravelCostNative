import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { Colors, Type } from "../../constants/theme";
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
      <Text style={styles.intro}>
        {i18n.t("paywallOwnIntro", { name: tripName || i18n.t("yourBudget") })}
      </Text>
      <View style={styles.numbers}>
        {numbers.map(({ key, value }) => (
          <View key={key} accessible style={styles.number}>
            <Text style={styles.value}>{value}</Text>
            <Text style={styles.label}>{i18n.t(LABEL_KEYS[key])}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export default OwnNumbers;

const styles = StyleSheet.create({
  intro: {
    ...Type.callout,
    color: Colors.ink2,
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
    ...Type.title2,
    ...Type.numeric,
    color: Colors.brand,
  },
  label: {
    ...Type.footnote,
    color: Colors.ink2,
  },
});
