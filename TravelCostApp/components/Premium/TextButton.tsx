import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";

type TextButtonProps = {
  testID: string;
  label: string;
  onPress: () => void;
};

/** The quiet way on, next to a button or a list of answers. */
const TextButton = ({ testID, label, onPress }: TextButtonProps) => {
  const layout = useLayoutProfile();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pressed && GlobalStyles.pressed]}
      onPress={onPress}
    >
      <Text style={[styles.label, { fontSize: layout.type(16) }]}>{label}</Text>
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
    color: GlobalStyles.colors.primary700,
    fontWeight: "600",
  },
});
