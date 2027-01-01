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
import { i18n } from "../../i18n/i18n";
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

/** The round X of ModalScreenHeader, at the same distance from the edge. */
const CLOSE_WELL = scaled(36);
const CLOSE_OUTDENT = -2;
const CLOSE_GAP = 8;

// The button around it is the library's and has no name of its own. It is
// read with the name of what is inside.
const CloseIcon = () => (
  <View style={styles.closeWell} accessibilityLabel={i18n.t("close")}>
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
  /**
   * The placeholder says that nothing is chosen. Without this it stands for
   * the value that is used while nothing is chosen, and reads like one.
   */
  placeholderIsHint?: boolean;
};

/**
 * Shared look of the closed DropDownPicker: what stands in the form. Spread
 * it after the picker's own props.
 */
export function pickerFieldProps({
  valid = true,
  variant = "field",
  shortValue = false,
  placeholderIsHint = false,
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
    placeholderStyle: [
      styles.fieldPlaceholder,
      placeholderIsHint && styles.fieldHint,
      isRow && styles.fieldRowValue,
    ],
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

/** A search for a name or a code: nothing to correct, nothing to capitalize. */
const SEARCH_INPUT_PROPS = {
  autoCorrect: false,
  autoCapitalize: "none" as const,
  spellCheck: false,
  clearButtonMode: "while-editing" as const,
  returnKeyType: "search" as const,
  selectionColor: Colors.brand2,
  cursorColor: Colors.brand2,
};

/**
 * With the keyboard up, the first tap on a row picks it. The keyboard leaves
 * when the list is moved.
 */
const LIST_PROPS = {
  keyboardShouldPersistTaps: "handled" as const,
  keyboardDismissMode: "on-drag" as const,
};

/**
 * Shared look of every DropDownPicker that opens as a sheet: the way out and
 * the title where every other sheet has them, and the row height of AppModal.
 * Spread it after `listMode="MODAL"`.
 */
export function pickerModalProps({
  title,
  searchPlaceholder,
  doneLabel,
}: PickerModalOptions) {
  // A list where several items are ticked ends with "Done" on the right, as
  // a form ends. Any other list is left with the X on the left.
  const isLeftWithX = !doneLabel;
  return {
    modalProps: {
      animationType: "slide" as const,
      presentationStyle: "pageSheet" as const,
    },
    // A sheet opens in no direction. Naming one spares the library from
    // measuring the field before every opening.
    dropDownDirection: "BOTTOM" as const,
    modalTitle: title,
    // The library applies the picker's own `textStyle` on top, so size comes from there.
    modalTitleStyle: [styles.title, isLeftWithX && styles.titleBesideClose],
    selectedItemLabelStyle: styles.selected,
    searchable: !!searchPlaceholder,
    searchPlaceholder,
    searchPlaceholderTextColor: Colors.ink3,
    searchTextInputProps: {
      ...SEARCH_INPUT_PROPS,
      accessibilityLabel: searchPlaceholder,
    },
    flatListProps: LIST_PROPS,
    // A search that finds nothing says so in the language of the app.
    translation: { NOTHING_TO_SHOW: i18n.t("noResults") },
    listMessageContainerStyle: styles.message,
    listMessageTextStyle: styles.messageText,
    modalContentContainerStyle: styles.sheet,
    searchContainerStyle: [
      styles.header,
      isLeftWithX && styles.headerCloseFirst,
    ],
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
  fieldHint: {
    color: Colors.ink3,
  },
  fieldArrow: {
    marginLeft: 6,
  },
  sheet: { backgroundColor: Colors.surface },
  // As high as ModalScreenHeader, so the X is where the other sheets have it.
  header: {
    minHeight: 68,
    paddingTop: 12,
    paddingBottom: 8,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  // The library puts its close button last. Turned around, it leads.
  headerCloseFirst: {
    flexDirection: "row-reverse",
  },
  title: { ...Type.headline },
  // In the middle of the sheet: as much room on the right as the X takes on
  // the left.
  titleBesideClose: {
    textAlign: "center",
    paddingRight: ModalTokens.touchTarget + CLOSE_GAP + CLOSE_OUTDENT,
  },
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
  // Below the search field, where the first row would be.
  message: {
    flex: 0,
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  messageText: { ...Type.body, color: Colors.ink3 },
  close: {
    width: ModalTokens.touchTarget,
    height: ModalTokens.touchTarget,
    marginLeft: CLOSE_OUTDENT,
    marginRight: CLOSE_GAP,
    alignItems: "center",
    justifyContent: "center",
  },
  closeWell: {
    width: CLOSE_WELL,
    height: CLOSE_WELL,
    borderRadius: CLOSE_WELL / 2,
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
