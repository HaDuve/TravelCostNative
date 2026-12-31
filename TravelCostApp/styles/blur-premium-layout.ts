import { Platform, StyleSheet } from "react-native";

import { Colors, Elevation } from "../constants/theme";
import { ModalTokens } from "./modal-tokens";

/** The card is a control: it stays this narrow on an iPad or a Mac. */
export const BLUR_PREMIUM_CARD_MAX_WIDTH = 420;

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
    maxWidth: BLUR_PREMIUM_CARD_MAX_WIDTH,
  },
  overlayCard: {
    width: "100%",
    padding: 16,
    borderRadius: ModalTokens.cardRadius,
    backgroundColor: Colors.surface,
    ...Elevation.overlay,
  },
});
