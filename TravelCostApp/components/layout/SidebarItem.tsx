import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";

import { Colors, Radius, Type } from "../../constants/theme";

type SidebarItemProps = {
  testID: string;
  label: string;
  isActive?: boolean;
  onPress: () => void;
  renderIcon: (color: string) => React.ReactNode;
};

/** One line of the desktop sidebar. */
export default function SidebarItem({
  testID,
  label,
  isActive = false,
  onPress,
  renderIcon,
}: SidebarItemProps) {
  const color = isActive ? Colors.brand : Colors.ink2;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isActive }}
      style={({ pressed }) => [
        styles.item,
        isActive && styles.itemActive,
        pressed && styles.itemPressed,
      ]}
    >
      <View style={styles.itemIcon}>{renderIcon(color)}</View>
      <Text
        numberOfLines={1}
        style={[styles.itemLabel, { color }, isActive && styles.itemLabelActive]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

SidebarItem.propTypes = {
  testID: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  isActive: PropTypes.bool,
  onPress: PropTypes.func.isRequired,
  renderIcon: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  item: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    gap: 12,
    // the system highlights it under the pointer (iOS 17 and newer)
    cursor: "pointer",
  },
  itemActive: {
    backgroundColor: Colors.tint,
  },
  itemPressed: {
    opacity: 0.6,
  },
  itemIcon: {
    width: 26,
    alignItems: "center",
  },
  itemLabel: {
    ...Type.callout,
    flex: 1,
  },
  itemLabelActive: {
    fontWeight: "600",
  },
});
