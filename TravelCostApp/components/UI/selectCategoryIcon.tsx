import { Pressable, StyleSheet } from "react-native";
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import { Colors, Pressed, scaled } from "../../constants/theme";
import { formatCategoryIconLabel } from "../../util/category-icons";

const TOUCH_TARGET_MIN = 48;

/** One icon of the grid a category's icon is picked from. */
const SelectCategoryIcon = ({
  selectedIconName,
  iconName,
  setSelectedIconName,
}) => {
  const selected = selectedIconName === iconName;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.iconButton,
        selected && styles.selectedIconButton,
        pressed && Pressed.dim,
      ]}
      onPress={() => setSelectedIconName(iconName)}
      accessibilityRole="button"
      accessibilityLabel={formatCategoryIconLabel(iconName)}
      accessibilityState={{ selected }}
    >
      <Ionicons
        name={iconName}
        size={scaled(26)}
        color={selected ? Colors.onBrand : Colors.ink2}
      />
    </Pressable>
  );
};

export default SelectCategoryIcon;

SelectCategoryIcon.propTypes = {
  selectedIconName: PropTypes.string.isRequired,
  iconName: PropTypes.string.isRequired,
  setSelectedIconName: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  iconButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    marginVertical: 4,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  // Filled, so the pick stands out among sixty outlines.
  selectedIconButton: {
    backgroundColor: Colors.brand,
  },
});
