import * as React from "react";
import { StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Colors, withAlpha } from "../../constants/theme";
import { PINNED_HEADER_FADE_HEIGHT } from "../../styles/trip-period-layout-tokens";

/**
 * Last child of the header of a tab. What scrolls away under the header
 * fades into the ground instead of ending at an edge.
 *
 * The header needs `pinnedHeaderStyle`, and what scrolls below it starts
 * with `PINNED_HEADER_FADE_HEIGHT` of free room.
 */
function PinnedHeaderFade({ testID }: { testID?: string }) {
  return (
    <LinearGradient
      testID={testID}
      pointerEvents="none"
      colors={[Colors.canvas, withAlpha(Colors.canvas, 0)]}
      style={styles.fade}
    />
  );
}

export default PinnedHeaderFade;

const styles = StyleSheet.create({
  // Hangs below the header by its own height, in points: iOS measures a
  // percentage inside the padding of the header.
  fade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -PINNED_HEADER_FADE_HEIGHT,
    height: PINNED_HEADER_FADE_HEIGHT,
  },
});

/** For the header itself: it lies over what follows, so the fade does too. */
export const pinnedHeaderStyle = { zIndex: 1 } as const;
