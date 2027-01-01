import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import { Colors, Pressed, scaled, TOUCH_TARGET } from "../../constants/theme";

const SIZE = scaled(22);

/** The "i" that explains the thing next to it. Opens an InfoModal. */
const InfoButton = ({
  containerStyle = undefined,
  onPress,
  testID = undefined,
  accessibilityLabel = undefined,
}) => {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        containerStyle,
        pressed && Pressed.dim,
      ]}
      hitSlop={Math.ceil((TOUCH_TARGET - SIZE) / 2)}
      onPress={onPress}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
    >
      <Ionicons
        name="information-circle-outline"
        size={SIZE}
        color={Colors.ink3}
      />
    </Pressable>
  );
};

export default InfoButton;

InfoButton.propTypes = {
  containerStyle: PropTypes.object,
  onPress: PropTypes.func.isRequired,
  testID: PropTypes.string,
  accessibilityLabel: PropTypes.string,
};

const styles = StyleSheet.create({
  container: {
    width: SIZE,
    height: SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
});
