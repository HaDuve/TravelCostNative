import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Colors, scaled } from "../../constants/theme";

export type ShareSegment = {
  key: string;
  value: number;
  color: string;
};

type ShareBarProps = {
  /** In the order they are drawn, left to right. */
  segments: ShareSegment[];
  /** What the bar shows, with every part and its share, for VoiceOver. */
  accessibilityLabel: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Parts under this share of the whole are drawn together as one gray rest. */
const SMALLEST_SHARE = 0.015;

/**
 * One whole split into its parts: a thin bar without text. The list below
 * it names every part and its amount; the bar shows the proportions at a
 * glance.
 */
function ShareBar({
  segments,
  accessibilityLabel,
  height = 12,
  style,
  testID,
}: ShareBarProps) {
  const parts = segments.filter((segment) => segment.value > 0);
  const total = parts.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) return null;

  const drawn = parts.filter(
    (segment) => segment.value / total >= SMALLEST_SHARE,
  );
  const rest = total - drawn.reduce((sum, segment) => sum + segment.value, 0);
  const barHeight = scaled(height);

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.bar,
        { height: barHeight, borderRadius: barHeight / 2 },
        style,
      ]}
    >
      {drawn.map((segment) => (
        <View
          key={segment.key}
          testID={testID ? `${testID}-segment` : undefined}
          style={{
            flexGrow: segment.value,
            flexBasis: 0,
            backgroundColor: segment.color,
          }}
        />
      ))}
      {rest > 0 && (
        <View
          style={{ flexGrow: rest, flexBasis: 0, backgroundColor: Colors.ink4 }}
        />
      )}
    </View>
  );
}

export default React.memo(ShareBar);

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignSelf: "stretch",
    overflow: "hidden",
    // the card shows through between two parts
    gap: 2,
  },
});
