import React from "react";
import PropTypes from "prop-types";

import InfoModal from "../UI/InfoModal";
import { i18n } from "../../i18n/i18n";

export type ExpenseTemplateHelpModalProps = {
  isVisible: boolean;
  onClose: () => void;
};

const ExpenseTemplateHelpModal = ({
  isVisible,
  onClose,
}: ExpenseTemplateHelpModalProps) => (
  <InfoModal
    isVisible={isVisible}
    onClose={onClose}
    title={i18n.t("templateExpensesHelpTitle")}
    text={i18n.t("templateExpensesHelpText")}
    testID="expense-template-help-modal"
    contentTestID="expense-template-help-content"
  />
);

ExpenseTemplateHelpModal.propTypes = {
  isVisible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default ExpenseTemplateHelpModal;
