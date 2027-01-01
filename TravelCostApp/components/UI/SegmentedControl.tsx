import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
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

/**
 * The labels keep their size at every text size of the device, as the labels
 * of the system's own segmented control do. Grown, they no longer fit side
 * by side, and each one is then fitted on its own: four labels, four sizes.
 */
export const SEGMENT_LABEL_MAX_FONT_SCALE = 1;

const TRACK_PADDING = 3;
const TRACK_BORDER = StyleSheet.hairlineWidth;
const SEGMENT_HEIGHT = scaled(34);
const SLIDE = { duration: 180 };
/** How long a tapped option may take to become the chosen one. */
const TAKE_UP_TIME = 600;

type SegmentFaceProps = {
  label?: string;
  icon?: IoniconName;
  color: string;
  /** In the bolder weight of the chosen option. */
  isChosen?: boolean;
};

/** What a segment shows: its icon, its label, or both. */
function SegmentFace({ label, icon, color, isChosen }: SegmentFaceProps) {
  return (
    <>
      {icon ? <Ionicons name={icon} size={scaled(17)} color={color} /> : null}
      {label ? (
        <View style={styles.labelBox}>
          {/* Not shown: it holds the width of the label in the bolder weight
              of the chosen one, so that nothing moves when the choice
              changes. */}
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            numberOfLines={1}
            maxFontSizeMultiplier={SEGMENT_LABEL_MAX_FONT_SCALE}
            style={[styles.label, styles.labelChosen, styles.labelRoom]}
          >
            {label}
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            maxFontSizeMultiplier={SEGMENT_LABEL_MAX_FONT_SCALE}
            style={[
              styles.label,
              styles.labelShown,
              { color },
              isChosen && styles.labelChosen,
            ]}
          >
            {label}
          </Text>
        </View>
      ) : null}
    </>
  );
}

type ThumbHandle = {
  /** Starts the slide to a segment before that segment is the chosen one. */
  slideTo: (box: Box) => void;
};

type ThumbProps = {
  /** Where the chosen segment lies, counted from inside the track's border. */
  box: Box;
  isBrand: boolean;
  testID?: string;
  /**
   * Every segment once more, in the color of the chosen one and laid out as
   * in the track. The thumb shows the part of them that it lies on.
   */
  children: React.ReactNode;
};

/**
 * The fill behind the chosen segment. It only exists once that segment has
 * been measured, so it appears in place and slides from then on.
 *
 * The labels on it are its own: one in the color of the chosen option for
 * every segment, cut off at its edge. So a label changes its color exactly
 * where the thumb is, also halfway through a slide.
 */
const Thumb = forwardRef<ThumbHandle, ThumbProps>(function Thumb(
  { box, isBrand, testID, children },
  ref,
) {
  const x = useSharedValue(box.x);
  const width = useSharedValue(box.width);
  const heading = useRef(box);

  const slideTo = useCallback(
    (next: Box) => {
      const { x: headingX, width: headingWidth } = heading.current;
      // a slide that is under way is not started again
      if (headingX === next.x && headingWidth === next.width) return;
      heading.current = next;
      x.value = withTiming(next.x, SLIDE);
      width.value = withTiming(next.width, SLIDE);
    },
    [x, width],
  );

  useImperativeHandle(ref, () => ({ slideTo }), [slideTo]);

  useEffect(() => {
    slideTo({ x: box.x, width: box.width });
  }, [box.x, box.width, slideTo]);

  const placement = useAnimatedStyle(() => ({
    width: width.value,
    transform: [{ translateX: x.value }],
  }));
  // Holds the labels still while the thumb moves over them.
  const counter = useAnimatedStyle(() => ({
    transform: [{ translateX: -x.value }],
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
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.thumbWindow}
      >
        <Animated.View
          testID={testID ? `${testID}-faces` : undefined}
          style={[styles.thumbFaces, counter]}
        >
          {children}
        </Animated.View>
      </View>
    </Animated.View>
  );
});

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
  const thumb = useRef<ThumbHandle>(null);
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
  const chosenColor = isBrand ? Colors.onBrand : Colors.ink;

  // A tapped option that does not become the chosen one (its screen may ask
  // for something first) gets the thumb back to where the choice still is.
  const chosenBox = useRef<Box | undefined>(undefined);
  useEffect(() => {
    chosenBox.current = chosen && {
      x: chosen.x - border,
      width: chosen.width,
    };
  }, [chosen, border]);
  const takeUp = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (takeUp.current) clearTimeout(takeUp.current);
    },
    [],
  );

  const slideAhead = (position: number) => {
    const box = boxes[position];
    if (!box || box.width <= 0 || !thumb.current) return;
    thumb.current.slideTo({ x: box.x - border, width: box.width });
    if (takeUp.current) clearTimeout(takeUp.current);
    takeUp.current = setTimeout(() => {
      takeUp.current = null;
      if (chosenBox.current) thumb.current?.slideTo(chosenBox.current);
    }, TAKE_UP_TIME);
  };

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
      {options.map((option, position) => {
        const selected = option.value === value;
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
              // The thumb leaves at once. What the choice changes on the
              // screen may take a moment to be built.
              slideAhead(position);
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.segment,
              SEGMENT_WIDTHS[width],
              pressed && !selected && styles.segmentPressed,
            ]}
          >
            <SegmentFace
              label={option.label}
              icon={option.icon}
              color={Colors.ink2}
            />
          </Pressable>
        );
      })}
      {chosen && chosen.width > 0 ? (
        <Thumb
          ref={thumb}
          testID={testID ? `${testID}-thumb` : undefined}
          box={{ x: chosen.x - border, width: chosen.width }}
          isBrand={isBrand}
        >
          {options.map((option, position) => {
            const box = boxes[position];
            if (!box || box.width <= 0) return null;
            return (
              <View
                key={option.value}
                testID={
                  option.testID ? `${option.testID}-chosen-face` : undefined
                }
                style={[
                  styles.segment,
                  styles.thumbFace,
                  SEGMENT_PADDINGS[width],
                  { left: box.x - border, width: box.width },
                ]}
              >
                <SegmentFace
                  label={option.label}
                  icon={option.icon}
                  color={chosenColor}
                  isChosen
                />
              </View>
            );
          })}
        </Thumb>
      ) : null}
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
  // Cuts the labels off at the edge of the thumb. A view of its own: on the
  // thumb itself the cut would take the shadow as well.
  thumbWindow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: Radius.pill,
    overflow: "hidden",
  },
  thumbFaces: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
  },
  thumbFace: {
    position: "absolute",
    top: 0,
    bottom: 0,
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
  labelChosen: {
    fontWeight: "600",
  },
  paddingFill: {
    paddingHorizontal: 6,
  },
  paddingContent: {
    paddingHorizontal: 8,
  },
});

const SEGMENT_WIDTHS = {
  fill: styles.segmentFill,
  content: styles.segmentContent,
  hug: styles.segmentHug,
};

/** The room a segment leaves beside its label, for its twin on the thumb. */
const SEGMENT_PADDINGS = {
  fill: styles.paddingFill,
  content: styles.paddingContent,
  hug: null,
};
