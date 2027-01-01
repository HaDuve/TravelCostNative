import React, { memo } from "react";
import { StyleSheet, View } from "react-native";

import { Colors, Radius, scaled } from "../../constants/theme";
import { useLayoutProfile } from "../../store/layout-context";

/** Where a row stands in its group; decides which corners are round. */
export type RowPosition = "first" | "middle" | "last" | "only";

export function rowPosition(index: number, count: number): RowPosition {
  if (count <= 1) return "only";
  if (index === 0) return "first";
  if (index === count - 1) return "last";
  return "middle";
}

/** Where the line between two rows starts: under the text of a row with a 40 point chip. */
export const ROW_SEPARATOR_INSET = 14 + scaled(40) + 12;

type RowCardProps = {
  position?: RowPosition;
  /** Left start of the line below the row. */
  separatorInset?: number;
  children: React.ReactNode;
};

/**
 * Draws the rows of one group as a single white card, also when a list
 * renders them one by one: round corners on the first and last row, a
 * hairline between rows. It clips its content, so a swipe action stays
 * inside the card.
 */
function RowCard({
  position = "only",
  separatorInset = ROW_SEPARATOR_INSET,
  children,
}: RowCardProps) {
  const layout = useLayoutProfile();
  const gutter = layout.space(3);
  const roundTop = position === "first" || position === "only";
  const roundBottom = position === "last" || position === "only";

  return (
    <View
      style={[
        styles.card,
        { marginHorizontal: gutter },
        roundTop && styles.roundTop,
        roundBottom && styles.roundBottom,
      ]}
    >
      {children}
      {!roundBottom && (
        <View
          pointerEvents="none"
          style={[styles.separator, { left: separatorInset }]}
        />
      )}
    </View>
  );
}

export default memo(RowCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    overflow: "hidden",
  },
  roundTop: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
  },
  roundBottom: {
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Radius.lg,
  },
  separator: {
    position: "absolute",
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.line,
  },
});
