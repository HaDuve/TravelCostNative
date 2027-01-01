import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  Colors,
  CONTROL_HEIGHT,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";

/** Left inset of the text in a form row, and of the hairline below it. */
export const FORM_ROW_INSET = 16;
/**
 * Where the value of a form row starts. The control fills the whole row, so
 * the whole row answers a tap, and keeps its content right of this line.
 */
export const FORM_ROW_VALUE_START = "44%";
/**
 * The same next to a long label, where the value is short: "Tägliches Budget
 * in EUR" and "45", "Devise du domicile" and "EUR".
 */
export const FORM_ROW_SHORT_VALUE_START = "62%";

type FormCardProps = {
  /** Rows. Leave out a hidden row here instead of letting it render nothing. */
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Fields that belong together, as one white card with hairlines between
 * its rows.
 */
export function FormCard({ children, style, testID }: FormCardProps) {
  const rows = React.Children.toArray(children);
  return (
    <View testID={testID} style={[styles.card, style]}>
      {rows.map((row, index) => (
        <View key={(row as React.ReactElement).key ?? index}>
          {index > 0 && <View style={styles.separator} />}
          {row}
        </View>
      ))}
    </View>
  );
}

type FormRowProps = {
  label: string;
  /** A small picture of the value next to the label, such as a flag. */
  accessory?: React.ReactNode;
  /** A button after the label, such as the "i" that explains the field. */
  labelAction?: React.ReactNode;
  invalid?: boolean;
  /**
   * The value is short, a number or a currency code, so the label gets most
   * of the row. The control starts at FORM_ROW_SHORT_VALUE_START then.
   */
  shortValue?: boolean;
  /**
   * The control: a picker or a pressable that shows the value. It lies under
   * the label and spans the row.
   */
  children: React.ReactNode;
  testID?: string;
};

/**
 * One field of a FormCard: what it is on the left, its value on the right.
 * The label does not take touches, so a tap on it reaches the control.
 */
export function FormRow({
  label,
  accessory,
  labelAction,
  invalid = false,
  shortValue = false,
  children,
  testID,
}: FormRowProps) {
  return (
    <View testID={testID} style={styles.row}>
      {children}
      <View
        pointerEvents="box-none"
        style={[styles.label, shortValue && styles.labelWide]}
      >
        <View pointerEvents="none" style={styles.labelContent}>
          {/* A long label takes a second line; only then does it shrink. */}
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[styles.labelText, invalid && styles.labelInvalid]}
          >
            {label}
          </Text>
          {accessory}
        </View>
        {labelAction}
      </View>
    </View>
  );
}

type FormStackedRowProps = {
  label: string;
  /** The value, or what to do while there is none. */
  value: string;
  /** The value is missing: it reads as an invitation, not as content. */
  isPlaceholder?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  invalid?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * A field of a FormCard whose value is too long to stand beside its label:
 * the label above, the value below. A tap opens its picker.
 */
export function FormStackedRow({
  label,
  value,
  isPlaceholder = false,
  icon = "chevron-expand",
  invalid = false,
  onPress,
  accessibilityLabel,
  testID,
}: FormStackedRowProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.stackedRow, pressed && Pressed.dim]}
    >
      <View style={styles.stackedTexts}>
        <Text style={[styles.stackedLabel, invalid && styles.labelInvalid]}>
          {label}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[
            styles.stackedValue,
            isPlaceholder && styles.stackedPlaceholder,
          ]}
        >
          {value}
        </Text>
      </View>
      <Ionicons name={icon} size={scaled(18)} color={Colors.ink4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: FORM_ROW_INSET,
    backgroundColor: Colors.line,
  },
  row: {
    minHeight: CONTROL_HEIGHT,
    justifyContent: "center",
  },
  label: {
    position: "absolute",
    left: FORM_ROW_INSET,
    top: 0,
    bottom: 0,
    width: "40%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  labelWide: {
    width: "58%",
  },
  labelContent: {
    // As wide as its text, so a button after it stands right behind the text.
    flexShrink: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  labelText: {
    ...Type.callout,
    flexShrink: 1,
  },
  stackedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: CONTROL_HEIGHT,
    paddingVertical: 10,
    paddingLeft: FORM_ROW_INSET,
    paddingRight: 14,
  },
  stackedTexts: {
    flex: 1,
    gap: 2,
  },
  stackedLabel: {
    ...Type.footnote,
    color: Colors.ink2,
  },
  stackedValue: {
    ...Type.callout,
    ...Type.numeric,
  },
  stackedPlaceholder: {
    color: Colors.brand2,
    fontWeight: "600",
  },
  labelInvalid: {
    color: Colors.negativeText,
  },
});
