import React from "react";
import PropTypes from "prop-types";

import { i18n } from "../../i18n/i18n";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import ActionRow from "../UI/ActionRow";
import { ActionRowGrid } from "../UI/ActionRowStack";

type MyBudgetsHubActionsProps = {
  onJoin: () => void;
  onAddAnother: () => void;
};

/** The two ways to get another budget, above the list of budgets. */
function MyBudgetsHubActions({
  onJoin,
  onAddAnother,
}: MyBudgetsHubActionsProps) {
  return (
    <ActionRowGrid
      testID="my-budgets-hub-actions"
      items={[
        {
          key: "add-budget",
          render: () => (
            <ActionRow
              testID="my-budgets-add-another"
              label={i18n.t("addAnotherBudget")}
              icon="add-circle-outline"
              onPress={() => {
                trackEvent(VexoEvents.CREATE_TRIP_FROM_PROFILE_PRESSED);
                onAddAnother();
              }}
            />
          ),
        },
        {
          key: "join-budget",
          render: () => (
            <ActionRow
              testID="my-budgets-join"
              label={i18n.t("joinBudget")}
              icon="people-outline"
              onPress={onJoin}
            />
          ),
        },
      ]}
    />
  );
}

export default MyBudgetsHubActions;

MyBudgetsHubActions.propTypes = {
  onJoin: PropTypes.func.isRequired,
  onAddAnother: PropTypes.func.isRequired,
};
