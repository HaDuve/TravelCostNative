import React, { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  Colors,
  Elevation,
  Radius,
  scaled,
  TOUCH_TARGET,
} from "../../constants/theme";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

export type SegmentedOption<T extends string> = {
  value: T;
  /** Shown in the segment. Leave it out for an icon-only segment. */
  label?: string;
  icon?: IoniconName;
  /** Read by VoiceOver; defaults to the label. */
  accessibilityLabel?: string;
  testID?: string;
};

export type SegmentedControlProps<T extends string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /**
   * "brand": the chosen segment is filled in the brand color, for the one
   * switch that leads a screen. "plain": a white thumb on a gray track.
   */
  variant?: "brand" | "plain";
  /** Segments share the width equally ("fill") or are small and fixed, for icons ("hug"). */
  width?: "fill" | "hug";
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const TRACK_PADDING = 3;
const SEGMENT_HEIGHT = scaled(34);

/** One choice out of a few, all visible: periods, chart types, plans. */
function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  variant = "plain",
  width = "fill",
  style,
  testID,
}: SegmentedControlProps<T>) {
  const [trackWidth, setTrackWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const segmentWidth =
    trackWidth > 0 ? (trackWidth - TRACK_PADDING * 2) / options.length : 0;
  const offset = useSharedValue(0);

  useEffect(() => {
    offset.value = withTiming(index * segmentWidth, { duration: 180 });
  }, [index, segmentWidth, offset]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));

  const isBrand = variant === "brand";
  const isHug = width === "hug";

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      onLayout={(event: LayoutChangeEvent) =>
        setTrackWidth(event.nativeEvent.layout.width)
      }
      style={[
        styles.track,
        isBrand ? styles.trackBrand : styles.trackPlain,
        isHug ? styles.trackHug : styles.trackFill,
        style,
      ]}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            isBrand ? styles.thumbBrand : styles.thumbPlain,
            { width: segmentWidth },
            thumbStyle,
          ]}
        />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        const color = selected
          ? isBrand
            ? Colors.onBrand
            : Colors.ink
          : Colors.ink2;
        return (
          <Pressable
            key={option.value}
            testID={option.testID}
            accessibilityRole="tab"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected }}
            hitSlop={{ top: 5, bottom: 5 }}
            onPress={() => {
              if (selected) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.segment,
              isHug && styles.segmentHug,
              pressed && !selected && styles.segmentPressed,
            ]}
          >
            {option.icon ? (
              <Ionicons name={option.icon} size={scaled(17)} color={color} />
            ) : null}
            {option.label ? (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                maxFontSizeMultiplier={1.3}
                style={[
                  styles.label,
                  { color },
                  selected && styles.labelSelected,
                ]}
              >
                {option.label}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default SegmentedControl;

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignItems: "center",
    padding: TRACK_PADDING,
    borderRadius: Radius.pill,
    minHeight: Math.max(SEGMENT_HEIGHT + TRACK_PADDING * 2, TOUCH_TARGET - 4),
  },
  trackFill: {
    width: "100%",
  },
  trackHug: {
    alignSelf: "flex-start",
    flexShrink: 0,
  },
  trackBrand: {
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
  },
  trackPlain: {
    backgroundColor: Colors.sunken,
  },
  thumb: {
    position: "absolute",
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: Radius.pill,
  },
  thumbBrand: {
    backgroundColor: Colors.brand,
  },
  thumbPlain: {
    backgroundColor: Colors.surface,
    ...Elevation.card,
    shadowOpacity: 0.12,
  },
  segment: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: SEGMENT_HEIGHT,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
  },
  // equal widths, so the thumb fits every segment
  segmentHug: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: scaled(46),
    paddingHorizontal: 0,
  },
  segmentPressed: {
    opacity: 0.55,
  },
  label: {
    fontSize: scaled(14),
    fontWeight: "500",
    letterSpacing: -0.1,
    textAlign: "center",
    flexShrink: 1,
  },
  labelSelected: {
    fontWeight: "600",
  },
});
