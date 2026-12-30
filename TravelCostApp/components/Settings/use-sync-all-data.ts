import { useContext, useRef, useState } from "react";
import { Alert } from "react-native";

import { i18n } from "../../i18n/i18n";
import { AuthContext } from "../../store/auth-context";
import { ExpensesContext } from "../../store/expenses-context";
import { MMKV_KEYS, setMMKVObject } from "../../store/mmkv";
import { NetworkContext } from "../../store/network-context";
import {
  secureStoreGetItem,
  secureStoreSetItem,
} from "../../store/secure-storage";
import { TripContext } from "../../store/trip-context";
import { UserContext } from "../../store/user-context";
import { activateTrip } from "../../util/activate-trip";
import safeLogError from "../../util/error";
import {
  fetchTrip,
  getAllExpenses,
  getTravellers,
  updateUser,
} from "../../util/http";
import { getOfflineQueue, sendOfflineQueue } from "../../util/offline-queue";
import { expireDailyTripCopies } from "../../util/trip";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";

/** "unsent": all downloaded, but this device's own changes still wait. */
export type SyncAllStatus = "idle" | "syncing" | "done" | "unsent" | "failed";

/**
 * Sends what waits on this device, then downloads the Active trip in full and
 * makes the other trips reload when they are next shown.
 */
export function useSyncAllData() {
  const { uid } = useContext(AuthContext);
  const { isConnected } = useContext(NetworkContext);
  const tripCtx = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const expenseCtx = useContext(ExpensesContext);
  const [status, setStatus] = useState<SyncAllStatus>("idle");
  const isSyncingRef = useRef(false);

  async function syncAllData() {
    if (isSyncingRef.current) return;
    if (!isConnected) {
      Alert.alert(i18n.t("noConnection"), i18n.t("checkConnectionError"));
      return;
    }
    trackEvent(VexoEvents.SYNC_ALL_DATA_PRESSED);
    isSyncingRef.current = true;
    setStatus("syncing");
    try {
      await sendOfflineQueue(
        userCtx.isSendingOfflineQueueMutex,
        userCtx.setIsSendingOfflineQueueMutex,
        { updateExpenseId: expenseCtx.updateExpenseId }
      );
      const hasUnsentChanges = getOfflineQueue().length > 0;

      await activateTrip(tripCtx.tripid, {
        uid,
        previousTripSnapshot: tripCtx.getcurrentTrip(),
        previousExpensesSnapshot: expenseCtx.expenses,
        fetchTrip,
        getTravellers,
        getAllExpenses,
        updateUser,
        secureStoreGetItem,
        secureStoreSetItem,
        setCurrentTrip: tripCtx.setCurrentTrip,
        saveTripDataInStorage: tripCtx.saveTripDataInStorage,
        saveTravellersInStorage: tripCtx.saveTravellersInStorage,
        // Replacing the ledger would drop Expenses the server doesn't have yet.
        setExpenses: hasUnsentChanges
          ? expenseCtx.mergeExpenses
          : expenseCtx.setExpenses,
        setExpensesCache: (nextExpenses) => {
          if (!hasUnsentChanges) {
            setMMKVObject(MMKV_KEYS.EXPENSES, nextExpenses);
          }
        },
        setFreshlyCreatedTo: userCtx.setFreshlyCreatedTo,
      });
      await userCtx.loadCatListFromAsyncInCtx(tripCtx.tripid);
      expireDailyTripCopies(userCtx.tripHistory ?? []);
      await userCtx.updateTripHistory();
      setStatus(hasUnsentChanges ? "unsent" : "done");
    } catch (error) {
      safeLogError(error);
      setStatus("failed");
    }
    isSyncingRef.current = false;
  }

  return { syncAllData, status };
}
