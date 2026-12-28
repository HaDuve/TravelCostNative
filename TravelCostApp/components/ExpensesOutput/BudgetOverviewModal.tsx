import React from "react";
import PropTypes from "prop-types";

import AppModal from "../UI/AppModal";
import { i18n } from "../../i18n/i18n";
import BudgetOverviewContent, {
  type BudgetOverviewContentProps,
} from "./BudgetOverviewContent";

export type BudgetOverviewModalProps = {
  isVisible: boolean;
  onClose: () => void;
} & BudgetOverviewContentProps;

const BudgetOverviewModal = ({
  isVisible,
  onClose,
  ...contentProps
}: BudgetOverviewModalProps) => {
  return (
    <AppModal
      isVisible={isVisible}
      onClose={onClose}
      title={i18n.t("overview")}
      backdropTestID="budget-overview-backdrop"
      closeTestID="budget-overview-close"
    >
      <BudgetOverviewContent {...contentProps} />
    </AppModal>
  );
};

BudgetOverviewModal.propTypes = {
  isVisible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default BudgetOverviewModal;
