import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";

import { GlobalStyles } from "../../constants/styles";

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
  const color = isActive
    ? GlobalStyles.colors.primary700
    : GlobalStyles.colors.textColor;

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
    borderRadius: 10,
    gap: 12,
    // the system highlights it under the pointer (iOS 17 and newer)
    cursor: "pointer",
  },
  itemActive: {
    backgroundColor: GlobalStyles.colors.gray500,
  },
  itemPressed: {
    opacity: 0.6,
  },
  itemIcon: {
    width: 26,
    alignItems: "center",
  },
  itemLabel: {
    flex: 1,
    fontSize: 17,
  },
  itemLabelActive: {
    fontWeight: "600",
  },
});
