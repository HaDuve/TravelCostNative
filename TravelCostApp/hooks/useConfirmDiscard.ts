import { useCallback, useEffect, useState } from "react";
import { useNavigation, usePreventRemove } from "@react-navigation/native";

import { alertDestructive } from "../components/Errors/Alert";
import { i18n } from "../i18n/i18n";

/**
 * Asks before a form with unsaved edits is closed, by its X or by swiping the
 * sheet down. Returns `leave`: run a navigation without asking, once saved.
 */
export function useConfirmDiscard(
  hasUnsavedEdits: boolean
): (navigate: () => void) => void {
  const navigation = useNavigation();
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);

  usePreventRemove(hasUnsavedEdits && !pendingLeave, ({ data }) => {
    alertDestructive(
      i18n.t("tripFormDiscardTitle"),
      i18n.t("tripFormDiscardText"),
      i18n.t("tripFormDiscard"),
      () => navigation.dispatch(data.action)
    );
  });

  // The guard is only lifted by the render that sets pendingLeave.
  useEffect(() => {
    pendingLeave?.();
  }, [pendingLeave]);

  return useCallback((navigate) => setPendingLeave(() => navigate), []);
}
