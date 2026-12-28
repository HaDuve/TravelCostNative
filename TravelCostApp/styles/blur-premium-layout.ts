import { Platform, StyleSheet } from "react-native";

import { GlobalStyles } from "../constants/styles";
import { dynamicScale } from "../util/scalingUtil";
import { ModalTokens } from "./modal-tokens";

/** Layout styles for the premium blur overlay card — exported for regression tests. */
export const blurPremiumLayoutStyles = StyleSheet.create({
  titleContainerBlur: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    ...StyleSheet.absoluteFillObject,
    paddingHorizontal: "5%",

    ...Platform.select({
      ios: {
        paddingBottom: "2%",
      },
      android: {
        paddingBottom: "0%",
        height: "105%",
      },
    }),
  },
  overlayCardWrap: {
    width: "100%",
    maxWidth: dynamicScale(420, false, 0.5),
  },
  overlayCard: {
    width: "100%",
    padding: 16,
    borderRadius: ModalTokens.cardRadius,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
});
