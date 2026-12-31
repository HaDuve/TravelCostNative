import { Text, TextProps, StyleSheet, Platform } from "react-native";
import React from "react";

interface TickProps extends TextProps {
  fontSize: number;
  children: React.ReactNode;
}

/**
 * Tick component for displaying individual numbers with consistent spacing
 */
const Tick: React.FC<TickProps> = ({ fontSize, style, children, ...rest }) => {
  return (
    <Text
      style={[
        styles.text,
        {
          fontSize,
          lineHeight: fontSize,
          height: fontSize,
          textAlign: "center",
        },
        style,
        // digits of equal width in the system font, so a changing digit
        // does not move its neighbours
        Platform.select({
          android: {
            fontFamily: "monospace",
            fontVariant: ["tabular-nums"],
          },
          default: {
            fontVariant: ["tabular-nums"],
          },
        }),
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
};

const styles = StyleSheet.create({
  text: {
    fontWeight: "bold",
  },
});

export default Tick;
