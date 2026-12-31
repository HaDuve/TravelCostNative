import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  Colors,
  CONTROL_HEIGHT,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";
import { ModalTokens } from "../../styles/modal-tokens";
import { FORM_ROW_SHORT_VALUE_START, FORM_ROW_VALUE_START } from "./FormCard";

type PickerModalOptions = {
  /** Header text of a short list. */
  title?: string;
  /** Turns the header into a search field; says what is being searched. */
  searchPlaceholder?: string;
  /** Text button instead of the X, for lists where several items are ticked. */
  doneLabel?: string;
};

const CloseIcon = () => (
  <View style={styles.closeWell}>
    <Ionicons
      name="close"
      size={ModalTokens.closeIconSize}
      color={Colors.ink2}
    />
  </View>
);

const TickIcon = () => (
  <Ionicons name="checkmark" size={scaled(22)} color={Colors.brand} />
);

const ChevronIcon = () => (
  <Ionicons name="chevron-expand" size={scaled(16)} color={Colors.ink4} />
);

type PickerFieldOptions = {
  /** False paints the field as wrong. */
  valid?: boolean;
  /**
   * "field" stands alone like a text field. "row" is the value of a FormRow:
   * no frame of its own, the value on the right.
   */
  variant?: "field" | "row";
  /**
   * The value of this row is short, such as a currency code: it starts where
   * a FormRow with `shortValue` ends its label.
   */
  shortValue?: boolean;
};

/**
 * Shared look of the closed DropDownPicker: what stands in the form. Spread
 * it after the picker's own props.
 */
export function pickerFieldProps({
  valid = true,
  variant = "field",
  shortValue = false,
}: PickerFieldOptions = {}) {
  const isRow = variant === "row";
  return {
    style: [
      isRow ? styles.fieldRow : styles.field,
      isRow && shortValue && styles.fieldRowShort,
      !valid && (isRow ? styles.fieldRowInvalid : styles.fieldInvalid),
    ],
    containerStyle: styles.fieldContainer,
    textStyle: styles.fieldText,
    labelStyle: isRow ? styles.fieldRowValue : undefined,
    placeholderStyle: [styles.fieldPlaceholder, isRow && styles.fieldRowValue],
    // A long value gets a little smaller before it is cut.
    labelProps: {
      numberOfLines: 1,
      adjustsFontSizeToFit: true,
      minimumFontScale: 0.8,
    },
    arrowIconContainerStyle: styles.fieldArrow,
    ArrowDownIconComponent: ChevronIcon,
    ArrowUpIconComponent: ChevronIcon,
  };
}

/**
 * Shared look of every DropDownPicker that opens as a sheet: same header, X and
 * row height as AppModal. Spread it after `listMode="MODAL"`.
 */
export function pickerModalProps({
  title,
  searchPlaceholder,
  doneLabel,
}: PickerModalOptions) {
  return {
    modalProps: {
      animationType: "slide" as const,
      presentationStyle: "pageSheet" as const,
    },
    modalTitle: title,
    // The library applies the picker's own `textStyle` on top, so size comes from there.
    modalTitleStyle: styles.title,
    selectedItemLabelStyle: styles.selected,
    searchable: !!searchPlaceholder,
    searchPlaceholder,
    searchPlaceholderTextColor: Colors.ink3,
    modalContentContainerStyle: styles.sheet,
    searchContainerStyle: styles.header,
    searchTextInputStyle: styles.search,
    listItemContainerStyle: styles.item,
    // The only item that can't be picked is the line between the pinned
    // items and the rest: draw it as a line.
    disabledItemContainerStyle: styles.separator,
    disabledItemLabelStyle: styles.separatorLabel,
    closeIconContainerStyle: doneLabel ? styles.done : styles.close,
    CloseIconComponent: doneLabel
      ? () => <Text style={styles.doneText}>{doneLabel}</Text>
      : CloseIcon,
    TickIconComponent: TickIcon,
  };
}

const styles = StyleSheet.create({
  fieldContainer: {
    backgroundColor: "transparent",
  },
  field: {
    minHeight: CONTROL_HEIGHT,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
  },
  fieldInvalid: {
    borderColor: Colors.negative,
    backgroundColor: Colors.negativeTint,
  },
  fieldRow: {
    minHeight: CONTROL_HEIGHT,
    paddingLeft: FORM_ROW_VALUE_START,
    paddingRight: 12,
    borderRadius: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
  },
  fieldRowShort: {
    paddingLeft: FORM_ROW_SHORT_VALUE_START,
  },
  fieldRowInvalid: {
    backgroundColor: Colors.negativeTint,
  },
  fieldText: {
    fontSize: scaled(16),
    color: Colors.ink,
  },
  fieldRowValue: {
    textAlign: "right",
  },
  fieldPlaceholder: {
    color: Colors.ink,
  },
  fieldArrow: {
    marginLeft: 6,
  },
  sheet: { backgroundColor: Colors.surface },
  header: {
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  title: { ...Type.headline },
  selected: { fontWeight: "600", color: Colors.brand },
  // A well, like the search fields of the system sheets.
  search: {
    minHeight: ModalTokens.touchTarget,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 0,
    backgroundColor: Colors.sunken,
    fontSize: scaled(16),
    color: Colors.ink,
  },
  item: { minHeight: 52, height: 52, paddingHorizontal: 20 },
  separator: {
    minHeight: 0,
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
    marginHorizontal: 20,
    paddingHorizontal: 0,
    backgroundColor: Colors.lineStrong,
    opacity: 1,
  },
  separatorLabel: { height: 0, opacity: 0 },
  close: {
    width: ModalTokens.touchTarget,
    height: ModalTokens.touchTarget,
    marginLeft: 8,
    marginRight: -6,
    alignItems: "center",
    justifyContent: "center",
  },
  closeWell: {
    width: ModalTokens.closeWellSize,
    height: ModalTokens.closeWellSize,
    borderRadius: ModalTokens.closeWellSize / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.sunken,
  },
  done: {
    minHeight: ModalTokens.touchTarget,
    marginLeft: 12,
    justifyContent: "center",
  },
  doneText: {
    fontSize: scaled(17),
    fontWeight: "600",
    color: Colors.brand,
  },
});
