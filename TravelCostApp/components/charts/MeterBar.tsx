import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Colors, scaled } from "../../constants/theme";

type MeterBarProps = {
  /** 0 to 1. */
  progress: number;
  color?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** A thin track with a filled part: one share of a whole, or use of a limit. */
function MeterBar({
  progress,
  color = Colors.brand2,
  height = 6,
  style,
  testID,
}: MeterBarProps) {
  const barHeight = scaled(height);
  const share = Number.isFinite(progress)
    ? Math.min(1, Math.max(0, progress))
    : 0;

  return (
    <View
      testID={testID}
      style={[
        styles.track,
        { height: barHeight, borderRadius: barHeight / 2 },
        style,
      ]}
    >
      {share > 0 && (
        <View
          style={{
            width: `${share * 100}%`,
            // a sliver still shows as a dot
            minWidth: barHeight,
            height: barHeight,
            borderRadius: barHeight / 2,
            backgroundColor: color,
          }}
        />
      )}
    </View>
  );
}

export default React.memo(MeterBar);

const styles = StyleSheet.create({
  track: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: Colors.sunken,
  },
});
