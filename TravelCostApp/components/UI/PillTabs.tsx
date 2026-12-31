import React, { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type LayoutChangeEvent,
} from "react-native";
import * as Haptics from "expo-haptics";

import { Colors, Pressed, Radius, scaled, Type } from "../../constants/theme";

export type PillTab<T extends string | number> = {
  value: T;
  label: string;
  testID?: string;
};

type PillTabsProps<T extends string | number> = {
  options: PillTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Space before the first and after the last pill: the page gutter. */
  inset?: number;
  testID?: string;
};

/** Where a pill lies in the row. */
type Box = { x: number; width: number };

const HEIGHT = scaled(36);

/**
 * How far the row has to be scrolled for a pill to stand in the middle of
 * what is seen of it, as far as the ends of the row allow. A pill that is cut
 * off at the edge is whole then, and the next one shows.
 */
export function offsetToCenter(
  box: Box,
  viewportWidth: number,
  contentWidth: number,
): number {
  const farthest = Math.max(0, contentWidth - viewportWidth);
  const centered = box.x + box.width / 2 - viewportWidth / 2;
  return Math.min(farthest, Math.max(0, centered));
}

/**
 * A row of pills that switches what is shown below it. Scrolls sideways, so
 * it takes any number of options and long words. For two to four short
 * options that always fit, use SegmentedControl.
 */
function PillTabs<T extends string | number>({
  options,
  value,
  onChange,
  inset = 16,
  testID,
}: PillTabsProps<T>) {
  const scroll = useRef<ScrollView>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const hasShownChosen = useRef(false);

  const chosen = boxes[options.findIndex((option) => option.value === value)];
  const chosenX = chosen?.x;
  const chosenWidth = chosen?.width;

  // Brings the chosen pill into view: in place at first, gliding from then on.
  useEffect(() => {
    if (chosenX == null || !chosenWidth || !viewportWidth || !contentWidth) {
      return;
    }
    scroll.current?.scrollTo({
      x: offsetToCenter(
        { x: chosenX, width: chosenWidth },
        viewportWidth,
        contentWidth,
      ),
      animated: hasShownChosen.current,
    });
    hasShownChosen.current = true;
  }, [chosenX, chosenWidth, viewportWidth, contentWidth]);

  const measure = (position: number) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setBoxes((known) => {
      const box = known[position];
      if (box && box.x === x && box.width === width) return known;
      const next = [...known];
      next[position] = { x, width };
      return next;
    });
  };

  return (
    <ScrollView
      ref={scroll}
      testID={testID}
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingHorizontal: inset }]}
      onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
      onContentSizeChange={(width) => setContentWidth(width)}
    >
      {options.map((option, position) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            testID={option.testID}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            hitSlop={{ top: 4, bottom: 4 }}
            onLayout={measure(position)}
            onPress={() => {
              if (selected) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.pill,
              selected && styles.pillSelected,
              pressed && !selected && Pressed.dim,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.label, selected && styles.labelSelected]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default PillTabs;

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
  },
  content: {
    alignItems: "center",
    gap: 8,
  },
  pill: {
    height: HEIGHT,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
  },
  pillSelected: {
    backgroundColor: Colors.brand,
    borderColor: Colors.brand,
  },
  label: {
    ...Type.subheadStrong,
    color: Colors.ink2,
  },
  labelSelected: {
    color: Colors.onBrand,
  },
});
