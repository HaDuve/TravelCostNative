import * as React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import type { LayoutProfile } from "../../util/layout";

type ResponsiveGridItem = {
  key: string;
  column?: "left" | "right";
  render: () => React.ReactNode;
};

type ResponsiveGridColumnMode = "breakpoint" | "landscape";

type ResponsiveGridProps = {
  layout: LayoutProfile;
  items: ResponsiveGridItem[];
  columnWidths?: [number, number];
  multiColumnWhen?: ResponsiveGridColumnMode;
  /** One column whatever the viewport, for when one side would be empty. */
  singleColumn?: boolean;
  /** Space between the items of a column. */
  itemGap?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

function assignColumns(items: ResponsiveGridItem[]) {
  const left: ResponsiveGridItem[] = [];
  const right: ResponsiveGridItem[] = [];

  items.forEach((item, index) => {
    const side = item.column ?? (index % 2 === 0 ? "left" : "right");
    if (side === "left") {
      left.push(item);
      return;
    }
    right.push(item);
  });

  return [left, right] as const;
}

export default function ResponsiveGrid({
  layout,
  items,
  columnWidths = [1, 1],
  multiColumnWhen = "breakpoint",
  singleColumn = false,
  itemGap,
  style,
  testID,
}: ResponsiveGridProps) {
  // percentage widths plus the gap are wider than the row and wrap
  const columnBasis = (share: number) =>
    layout.isDesktop ? 0 : (`${(share / totalWidth) * 100}%` as const);
  const isMultiColumn =
    !singleColumn &&
    (multiColumnWhen === "landscape"
      ? layout.orientation === "landscape" && !layout.isDesktop // forms sit in a sheet there
      : layout.breakpoint !== "narrow");
  const [leftColumn, rightColumn] = assignColumns(items);
  const totalWidth = columnWidths[0] + columnWidths[1];

  if (!isMultiColumn) {
    return (
      <View testID={testID} style={[{ gap: itemGap }, style]}>
        {items.map((item) => (
          <React.Fragment key={item.key}>{item.render()}</React.Fragment>
        ))}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      style={[{ flexDirection: "row", flexWrap: "wrap", gap: layout.space(3) }, style]}
    >
      <View
        testID="responsive-grid-column"
        style={{
          flexGrow: columnWidths[0],
          flexBasis: columnBasis(columnWidths[0]),
          gap: itemGap,
        }}
      >
        {leftColumn.map((item) => (
          <React.Fragment key={item.key}>{item.render()}</React.Fragment>
        ))}
      </View>
      <View
        testID="responsive-grid-column"
        style={{
          flexGrow: columnWidths[1],
          flexBasis: columnBasis(columnWidths[1]),
          gap: itemGap,
        }}
      >
        {rightColumn.map((item) => (
          <React.Fragment key={item.key}>{item.render()}</React.Fragment>
        ))}
      </View>
    </View>
  );
}
