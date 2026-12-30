import React, { useContext } from "react";
import { StyleSheet, Text, View } from "react-native";

import { GlobalStyles } from "../../../constants/styles";
import { ExpensesContext } from "../../../store/expenses-context";
import { useLayoutProfile } from "../../../store/layout-context";
import { TripContext } from "../../../store/trip-context";
import { actionRowCardShell } from "../../../styles/action-row-tokens";
import { IDEA_TEXT, ownNumbers } from "../../../util/premium-ideas";

/** Idea 2: what someone has already put into the open budget. */
const OwnNumbersCard = () => {
  const layout = useLayoutProfile();
  const { expenses } = useContext(ExpensesContext);
  const { tripName } = useContext(TripContext);
  const numbers = ownNumbers(expenses);
  if (!numbers) return null;
  const shown = (["expenses", "days", "countries", "currencies"] as const)
    // One country or one currency is nothing to be proud of.
    .filter((key) => numbers[key] > 1)
    .slice(0, 3);
  return (
    <View
      testID="idea-own-numbers"
      style={[
        actionRowCardShell,
        { gap: layout.space(1), padding: layout.space(3) },
      ]}
    >
      <Text style={[styles.title, { fontSize: layout.type(15) }]}>
        {tripName
          ? `${tripName}: ${IDEA_TEXT.ownNumbersTitle.toLowerCase()}`
          : IDEA_TEXT.ownNumbersTitle}
      </Text>
      <View style={styles.numbers}>
        {shown.map((key) => (
          <View key={key} accessible style={styles.number}>
            <Text style={[styles.value, { fontSize: layout.type(26) }]}>
              {numbers[key]}
            </Text>
            <Text style={[styles.label, { fontSize: layout.type(13) }]}>
              {IDEA_TEXT[key]}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export default OwnNumbersCard;

const styles = StyleSheet.create({
  title: {
    color: GlobalStyles.colors.textColor,
    fontWeight: "600",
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
    color: GlobalStyles.colors.primary700,
    fontWeight: "800",
  },
  label: {
    color: GlobalStyles.colors.gray700,
  },
});
