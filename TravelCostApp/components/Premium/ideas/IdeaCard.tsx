import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { GlobalStyles } from "../../../constants/styles";
import { useLayoutProfile } from "../../../store/layout-context";

type IdeaCardProps = React.PropsWithChildren<{
  testID: string;
  title: string;
  text?: string;
  /** As wide as its neighbours, for a page with its own padding. */
  isInset?: boolean;
}>;

/** The mint card the ideas on the list and the status page share. */
const IdeaCard = ({
  testID,
  title,
  text,
  isInset = true,
  children,
}: IdeaCardProps) => {
  const layout = useLayoutProfile();
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          gap: layout.space(1),
          marginBottom: layout.space(2),
          marginHorizontal: isInset ? layout.space(2) : 0,
          marginTop: isInset ? layout.space(2) : 0,
          padding: layout.space(2),
        },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: layout.type(18) }]}
      >
        {title}
      </Text>
      {text ? (
        <Text style={[styles.text, { fontSize: layout.type(15) }]}>{text}</Text>
      ) : null}
      {children}
    </View>
  );
};

export default IdeaCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: GlobalStyles.colors.primary50,
    borderRadius: 16,
  },
  title: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "700",
  },
  text: {
    color: GlobalStyles.colors.textColor,
  },
});
