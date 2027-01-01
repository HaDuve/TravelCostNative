import { StyleSheet, Text, Pressable } from "react-native";
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import {
  Colors,
  CONTROL_HEIGHT,
  Pressed,
  Radius,
  scaled,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { toShortFormat, toShortSpan } from "../../util/date";

/**
 * Shows the picked day or span of days and opens the calendar. "field"
 * stands alone like a text field, "row" is the value of a FormRow.
 */
const DatePickerContainer = ({
  openDatePickerRange,
  startDate,
  endDate,
  dateIsRanged,
  variant = "field",
  containerStyle = undefined,
  testID = undefined,
}) => {
  const start = startDate ? toShortFormat(new Date(startDate)) : "";
  const value =
    dateIsRanged && startDate && endDate
      ? toShortSpan(new Date(startDate), new Date(endDate))
      : start;
  const isRow = variant === "row";

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${i18n.t("dateLabel")}, ${value}`}
      onPress={openDatePickerRange}
      style={({ pressed }) => [
        isRow ? styles.row : styles.field,
        containerStyle,
        pressed && Pressed.dim,
      ]}
    >
      {/* A span over New Year names two years: smaller before it is cut. */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={[styles.value, isRow && styles.valueRow]}
      >
        {value}
      </Text>
      <Ionicons
        name={isRow ? "chevron-expand" : "calendar-outline"}
        size={scaled(isRow ? 16 : 18)}
        color={isRow ? Colors.ink4 : Colors.brand2}
      />
    </Pressable>
  );
};

export default DatePickerContainer;

DatePickerContainer.propTypes = {
  openDatePickerRange: PropTypes.func.isRequired,
  startDate: PropTypes.string,
  endDate: PropTypes.string,
  dateIsRanged: PropTypes.bool.isRequired,
  variant: PropTypes.oneOf(["field", "row"]),
  containerStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: CONTROL_HEIGHT,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: CONTROL_HEIGHT,
    // "Date" is short in every language, and a span of days is long
    paddingLeft: "30%",
    paddingRight: 12,
  },
  value: {
    flex: 1,
    fontSize: scaled(16),
    color: Colors.ink,
    fontVariant: ["tabular-nums"],
  },
  valueRow: {
    textAlign: "right",
  },
});
