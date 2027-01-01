import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  Colors,
  dataGlyphColor,
  Radius,
  scaled,
  withAlpha,
} from "../../constants/theme";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

export type IconChipProps = {
  icon: string;
  /** Color of the glyph; the chip behind it is a light tint of it. */
  color?: string;
  /** Edge length in points, before the iPad and Mac scale. */
  size?: number;
  /** A filled chip with a white glyph, for the one thing that is selected. */
  solid?: boolean;
  /** Grayed out, for hidden special Expenses. */
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Categories store the outline icons. Inside a chip the filled glyph reads
 * better, so use it where the icon set has one.
 */
export function filledIconName(icon: string): IoniconName {
  const filled = icon?.replace(/-outline$/, "");
  const glyphs = Ionicons.glyphMap as Record<string, number> | undefined;
  if (filled && glyphs && filled in glyphs) return filled as IoniconName;
  return icon as IoniconName;
}

/** The rounded square that carries a category or feature icon in lists. */
function IconChip({
  icon,
  color = Colors.brand2,
  size = 40,
  solid = false,
  muted = false,
  style,
  testID,
}: IconChipProps) {
  const edge = scaled(size);
  const glyphColor = muted
    ? Colors.ink4
    : solid
      ? Colors.onBrand
      : dataGlyphColor(color);
  const background = muted
    ? Colors.sunken
    : solid
      ? color
      : withAlpha(color, 0.14);

  return (
    <View
      testID={testID}
      style={[
        styles.chip,
        {
          width: edge,
          height: edge,
          borderRadius: Math.round(edge * 0.3),
          backgroundColor: background,
        },
        style,
      ]}
    >
      <Ionicons
        name={filledIconName(icon)}
        size={Math.round(edge * 0.52)}
        color={glyphColor}
      />
    </View>
  );
}

export default React.memo(IconChip);

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.sm,
  },
});
