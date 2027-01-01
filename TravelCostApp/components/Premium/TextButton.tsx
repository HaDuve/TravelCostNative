import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { Colors, Pressed, Type } from "../../constants/theme";

type TextButtonProps = {
  testID: string;
  label: string;
  onPress: () => void;
};

/** The quiet way on, next to a button or a list of answers. */
const TextButton = ({ testID, label, onPress }: TextButtonProps) => {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pressed && Pressed.dim]}
      onPress={onPress}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
};

export default TextButton;

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 16,
  },
  label: {
    ...Type.calloutStrong,
    color: Colors.brand2,
  },
});
