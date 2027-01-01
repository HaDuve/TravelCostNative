import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";
import * as Haptics from "expo-haptics";

import AppModal from "../UI/AppModal";
import ExpenseListRow from "../ExpensesOutput/ExpenseListRow";
import ExpenseTemplateHelpModal from "./ExpenseTemplateHelpModal";
import { Colors, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import type { ExpenseData } from "../../util/expense";
import { useLayoutProfile } from "../../store/layout-context";
import InfoButton from "../UI/InfoButton";
import { ModalTokens } from "../../styles/modal-tokens";

export type ExpenseTemplatePickerModalProps = {
  isVisible: boolean;
  onClose: () => void;
  templates: ExpenseData[];
  topDuplicateCount: number;
  onSelectTemplate: (expense: ExpenseData) => void;
  onLoadMore: () => void;
};

const ExpenseTemplatePickerModal = ({
  isVisible,
  onClose,
  templates,
  topDuplicateCount,
  onSelectTemplate,
  onLoadMore,
}: ExpenseTemplatePickerModalProps) => {
  const [helpVisible, setHelpVisible] = useState(false);
  const hasTopSection = topDuplicateCount > 0;
  const cardPadding = useLayoutProfile().space(3);
  const subtitleStyle = [styles.sectionSubtitle, { marginLeft: cardPadding }];

  const openHelp = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setHelpVisible(true);
  }, []);

  const closeHelp = useCallback(() => {
    setHelpVisible(false);
  }, []);

  useEffect(() => {
    if (!isVisible) {
      setHelpVisible(false);
    }
  }, [isVisible]);

  const renderItem = ({
    item,
    index,
  }: {
    item: ExpenseData;
    index: number;
  }) => {
    const isFirst = index === 0;
    const isThird = index === 3;

    return (
      <View>
        {isFirst && hasTopSection && (
          <Text style={subtitleStyle}>{i18n.t("mostUsedExpenses")}</Text>
        )}
        {isThird && hasTopSection && (
          <Text style={subtitleStyle}>{i18n.t("lastUsedExpenses")}</Text>
        )}
        {isFirst && !hasTopSection && (
          <Text style={subtitleStyle}>{i18n.t("lastUsedExpenses")}</Text>
        )}
        <ExpenseListRow
          {...item}
          layoutVariant="templatePicker"
          onPress={() => onSelectTemplate(item)}
        />
      </View>
    );
  };

  return (
    <AppModal
      isVisible={isVisible}
      onClose={onClose}
      title={i18n.t("templateExpenses")}
      size="list"
      testID="expense-template-picker-modal"
      backdropTestID="expense-template-picker-backdrop"
      closeTestID="expense-template-picker-close"
      contentTestID="expense-template-picker-content"
      contentStyle={styles.modalContent}
      headerAccessory={
        <InfoButton
          testID="expense-template-picker-info"
          accessibilityLabel={i18n.t("templateExpensesHelpTitle")}
          containerStyle={styles.infoButton}
          onPress={openHelp}
        />
      }
    >
      <ExpenseTemplateHelpModal isVisible={helpVisible} onClose={closeHelp} />
      {/* The rows bring their own side padding, so they run to the card edge,
          and end in the round corners of the card. */}
      <View
        testID="expense-template-picker-list-frame"
        style={[styles.listFrame, { marginHorizontal: -cardPadding }]}
      >
        <FlatList
          testID="expense-template-picker-list"
          data={templates}
          keyExtractor={(item, index) =>
            item.id ?? `${item.description}-${index}`
          }
          renderItem={renderItem}
          onEndReachedThreshold={0.5}
          onEndReached={onLoadMore}
          style={styles.list}
        />
      </View>
    </AppModal>
  );
};

ExpenseTemplatePickerModal.propTypes = {
  isVisible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  templates: PropTypes.array.isRequired,
  topDuplicateCount: PropTypes.number.isRequired,
  onSelectTemplate: PropTypes.func.isRequired,
  onLoadMore: PropTypes.func.isRequired,
};

export default ExpenseTemplatePickerModal;

const styles = StyleSheet.create({
  modalContent: { paddingBottom: 0 },
  infoButton: { marginHorizontal: 12 },
  // Same as the day headers of the Expense list.
  sectionSubtitle: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    marginTop: 10,
    marginBottom: 4,
  },
  listFrame: {
    flexShrink: 1,
    maxHeight: scaled(520),
    overflow: "hidden",
    borderBottomLeftRadius: ModalTokens.cardRadius,
    borderBottomRightRadius: ModalTokens.cardRadius,
  },
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
});
