import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { layoutFor } from "../../util/layout";

const TOUCH_TARGET = 48;

export type ModalScreenHeaderProps = {
  title: string;
  /** Lines before the title is cut off, for titles that end in an amount. */
  titleLines?: number;
  /** X leaves the flow, the chevron goes back one step inside it. */
  leading: "close" | "back";
  onLeadingPress: () => void;
  leadingTestID?: string;
  /** One icon or text button, at least 48 wide so the title stays centered. */
  trailing?: React.ReactNode;
  testID?: string;
};

/** Header of a full-screen modal: way out on the left, title, one action. */
const ModalScreenHeader = ({
  title,
  titleLines = 1,
  leading,
  onLeadingPress,
  leadingTestID,
  trailing,
  testID,
}: ModalScreenHeaderProps) => {
  const layout = layoutFor(useWindowDimensions());
  const insets = useSafeAreaInsets();

  return (
    <View
      testID={testID}
      style={[
        styles.header,
        {
          paddingTop: Math.max(insets.top, layout.space(1)),
          paddingBottom: layout.space(1),
          paddingHorizontal: layout.space(2),
          gap: layout.space(1),
        },
      ]}
    >
      <Pressable
        testID={leadingTestID}
        accessibilityRole="button"
        accessibilityLabel={i18n.t(leading)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.button,
          pressed && GlobalStyles.pressed,
        ]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onLeadingPress();
        }}
      >
        <Ionicons
          name={leading === "close" ? "close-outline" : "chevron-back-outline"}
          size={layout.type(28)}
          color={GlobalStyles.colors.textColor}
        />
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: layout.type(18) }]}
        numberOfLines={titleLines}
      >
        {title}
      </Text>
      {trailing ?? <View style={styles.button} />}
    </View>
  );
};

export default ModalScreenHeader;

ModalScreenHeader.propTypes = {
  title: PropTypes.string.isRequired,
  titleLines: PropTypes.number,
  leading: PropTypes.oneOf(["close", "back"]).isRequired,
  onLeadingPress: PropTypes.func.isRequired,
  leadingTestID: PropTypes.string,
  trailing: PropTypes.node,
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  button: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    textAlign: "center",
    color: GlobalStyles.colors.textColor,
    fontWeight: "600",
  },
});
