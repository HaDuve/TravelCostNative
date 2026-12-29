import React from "react";
import { StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { GlobalStyles } from "../../constants/styles";
import { ModalTokens } from "../../styles/modal-tokens";
import { dynamicScale } from "../../util/scalingUtil";

type PickerModalOptions = {
  /** Header text of a short list. */
  title?: string;
  /** Turns the header into a search field; says what is being searched. */
  searchPlaceholder?: string;
  /** Text button instead of the X, for lists where several items are ticked. */
  doneLabel?: string;
};

const CloseIcon = () => (
  <Ionicons
    name="close"
    size={ModalTokens.closeIconSize}
    color={GlobalStyles.colors.gray700}
  />
);

const TickIcon = () => (
  <Ionicons
    name="checkmark"
    size={ModalTokens.closeIconSize}
    color={GlobalStyles.colors.primary700}
  />
);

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
    searchPlaceholderTextColor: GlobalStyles.colors.gray700,
    modalContentContainerStyle: styles.sheet,
    searchContainerStyle: styles.header,
    searchTextInputStyle: styles.search,
    listItemContainerStyle: styles.item,
    closeIconContainerStyle: doneLabel ? styles.done : styles.close,
    CloseIconComponent: doneLabel
      ? () => <Text style={styles.doneText}>{doneLabel}</Text>
      : CloseIcon,
    TickIconComponent: TickIcon,
  };
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: GlobalStyles.colors.backgroundColor },
  header: {
    minHeight: 60,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: GlobalStyles.colors.gray600,
  },
  title: { fontWeight: "bold" },
  selected: { fontWeight: "600" },
  search: {
    minHeight: ModalTokens.touchTarget,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderColor: GlobalStyles.colors.primaryGrayed,
    fontSize: dynamicScale(16, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  item: { minHeight: 48, height: 48, paddingHorizontal: 16 },
  close: {
    width: ModalTokens.touchTarget,
    height: ModalTokens.touchTarget,
    marginLeft: 8,
    marginRight: -10,
    alignItems: "center",
    justifyContent: "center",
  },
  done: {
    minHeight: ModalTokens.touchTarget,
    marginLeft: 12,
    justifyContent: "center",
  },
  doneText: {
    fontSize: dynamicScale(17, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.primary700,
  },
});
