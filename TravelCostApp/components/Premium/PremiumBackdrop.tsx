import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Colors } from "../../constants/theme";

/** Lime at the top of the screen that fades into the page. */
const WASH = ["#DDEB96", "#EBF3C8", Colors.canvas] as const;
const WASH_HEIGHT = 440;

type PremiumBackdropProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * The ground of the Premium screens: the page of the rest of the app, with
 * Premium's lime washed over its top. Cards on it stay white and readable.
 */
const PremiumBackdrop = ({ children, style, testID }: PremiumBackdropProps) => (
  <View testID={testID} style={[styles.screen, style]}>
    <LinearGradient
      pointerEvents="none"
      colors={WASH}
      locations={[0, 0.5, 1]}
      style={styles.wash}
    />
    {children}
  </View>
);

export default PremiumBackdrop;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  wash: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: WASH_HEIGHT,
  },
});
