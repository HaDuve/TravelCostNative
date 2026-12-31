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
  /**
   * "fill": the segments share the width equally. "content": each segment
   * takes what its label needs and they share the rest, for many labels of
   * different lengths ("Aujourd'hui", "Mois"). "hug": small and fixed, for
   * icons.
   */
  width?: "fill" | "content" | "hug";
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Where a segment lies in the track. */
type Box = { x: number; width: number };

const TRACK_PADDING = 3;
const TRACK_BORDER = StyleSheet.hairlineWidth;
const SEGMENT_HEIGHT = scaled(34);
const SLIDE = { duration: 180 };

type ThumbProps = {
  box: Box;
  isBrand: boolean;
  testID?: string;
};

/**
 * The fill behind the chosen segment. It only exists once that segment has
 * been measured, so it appears in place and slides from then on.
 */
function Thumb({ box, isBrand, testID }: ThumbProps) {
  const x = useSharedValue(box.x);
  const width = useSharedValue(box.width);

  useEffect(() => {
    x.value = withTiming(box.x, SLIDE);
    width.value = withTiming(box.width, SLIDE);
  }, [box.x, box.width, x, width]);

  const placement = useAnimatedStyle(() => ({
    width: width.value,
    transform: [{ translateX: x.value }],
  }));

  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[
        styles.thumb,
        isBrand ? styles.thumbBrand : styles.thumbPlain,
        placement,
      ]}
    />
  );
}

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
  const [boxes, setBoxes] = useState<Box[]>([]);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const isBrand = variant === "brand";
  const isHug = width === "hug";
  const chosen = boxes[index];
  // Positions count from the outer edge of the track, the thumb from inside
  // its border.
  const border = isBrand ? TRACK_BORDER : 0;

  const measure = (position: number) => (event: LayoutChangeEvent) => {
    const { x, width: segmentWidth } = event.nativeEvent.layout;
    setBoxes((known) => {
      const box = known[position];
      if (box && box.x === x && box.width === segmentWidth) return known;
      const next = [...known];
      next[position] = { x, width: segmentWidth };
      return next;
    });
  };

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={[
        styles.track,
        isBrand ? styles.trackBrand : styles.trackPlain,
        isHug ? styles.trackHug : styles.trackFill,
        style,
      ]}
    >
      {chosen && chosen.width > 0 ? (
        <Thumb
          testID={testID ? `${testID}-thumb` : undefined}
          box={{ x: chosen.x - border, width: chosen.width }}
          isBrand={isBrand}
        />
      ) : null}
      {options.map((option, position) => {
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
            onLayout={measure(position)}
            onPress={() => {
              if (selected) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.segment,
              SEGMENT_WIDTHS[width],
              pressed && !selected && styles.segmentPressed,
            ]}
          >
            {option.icon ? (
              <Ionicons name={option.icon} size={scaled(17)} color={color} />
            ) : null}
            {option.label ? (
              <View style={styles.labelBox}>
                {/* Not shown: it holds the width of the label in the bolder
                    weight of the chosen one, so that nothing moves when the
                    choice changes. */}
                <Text
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  style={[styles.label, styles.labelSelected, styles.labelRoom]}
                >
                  {option.label}
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  maxFontSizeMultiplier={1.3}
                  style={[
                    styles.label,
                    styles.labelShown,
                    { color },
                    selected && styles.labelSelected,
                  ]}
                >
                  {option.label}
                </Text>
              </View>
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
    borderWidth: TRACK_BORDER,
    borderColor: Colors.lineStrong,
  },
  trackPlain: {
    backgroundColor: Colors.sunken,
  },
  thumb: {
    position: "absolute",
    left: 0,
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: SEGMENT_HEIGHT,
    borderRadius: Radius.pill,
  },
  // Equal shares of the track.
  segmentFill: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    paddingHorizontal: 6,
  },
  // As wide as the label needs; what is left over is shared equally. No
  // `flex` here: next to it, Yoga reads an "auto" basis as zero.
  segmentContent: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: "auto",
    paddingHorizontal: 8,
  },
  // Small and of one width.
  segmentHug: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: scaled(46),
  },
  segmentPressed: {
    opacity: 0.55,
  },
  labelBox: {
    flexShrink: 1,
  },
  label: {
    fontSize: scaled(14),
    fontWeight: "500",
    letterSpacing: -0.1,
    textAlign: "center",
  },
  labelRoom: {
    opacity: 0,
  },
  labelShown: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  labelSelected: {
    fontWeight: "600",
  },
});

const SEGMENT_WIDTHS = {
  fill: styles.segmentFill,
  content: styles.segmentContent,
  hug: styles.segmentHug,
};
