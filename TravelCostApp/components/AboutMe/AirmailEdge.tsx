import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { GlobalStyles } from "../../constants/styles";
import { MODAL_MAX_WIDTH } from "../../util/modal-frame-layout";

const HEIGHT = 8;
const STRIPE = 14;
const GAP = 8;
const STEP = STRIPE + GAP;

/** Every second slanted stripe, starting with the first or the second one. */
function stripes(first: 0 | 1) {
  let path = "";
  for (let x = (first - 1) * STEP; x < MODAL_MAX_WIDTH; x += 2 * STEP) {
    path += `M${x + HEIGHT} 0h${STRIPE}l${-HEIGHT} ${HEIGHT}h${-STRIPE}z`;
  }
  return path;
}

const GREEN = stripes(0);
const ORANGE = stripes(1);

/** The striped edge of an airmail letter, in the colors of the app. */
const AirmailEdge = () => (
  <View
    style={styles.edge}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    <Svg width={MODAL_MAX_WIDTH} height={HEIGHT}>
      <Path d={GREEN} fill={GlobalStyles.colors.primary500} />
      <Path d={ORANGE} fill={GlobalStyles.colors.accent500} />
    </Svg>
  </View>
);

export default AirmailEdge;

const styles = StyleSheet.create({
  edge: {
    height: HEIGHT,
    overflow: "hidden",
  },
});
