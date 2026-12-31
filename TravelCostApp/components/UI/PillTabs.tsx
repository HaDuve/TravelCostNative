import React from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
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

const HEIGHT = scaled(36);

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
  return (
    <ScrollView
      testID={testID}
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingHorizontal: inset }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            testID={option.testID}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            hitSlop={{ top: 4, bottom: 4 }}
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
