import { useContext, useRef, useState } from "react";
import { Alert } from "react-native";
import Toast from "react-native-toast-message";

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
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";

/** Makes another trip the Active trip, straight from the My Budgets list. */
export function useSwitchTrip() {
  const { uid } = useContext(AuthContext);
  const { isConnected } = useContext(NetworkContext);
  const tripCtx = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const expenseCtx = useContext(ExpensesContext);
  const [switchingTripId, setSwitchingTripId] = useState<string | null>(null);
  const isSwitchingRef = useRef(false);

  async function switchTrip(tripid: string) {
    if (isSwitchingRef.current) return;
    if (!isConnected) {
      Alert.alert(i18n.t("noConnection"), i18n.t("checkConnectionError"));
      return;
    }
    trackEvent(VexoEvents.SET_ACTIVE_TRIP_PRESSED, { tripId: tripid });
    isSwitchingRef.current = true;
    setSwitchingTripId(tripid);
    try {
      const { tripData } = await activateTrip(tripid, {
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
        setExpenses: expenseCtx.setExpenses,
        setExpensesCache: (nextExpenses) =>
          setMMKVObject(MMKV_KEYS.EXPENSES, nextExpenses),
        setFreshlyCreatedTo: userCtx.setFreshlyCreatedTo,
      });
      // Names and icons of this trip's Expenses come from its own list.
      await userCtx.loadCatListFromAsyncInCtx(tripid);
      Toast.show({
        type: "success",
        text1: i18n.t("leaveTripNowShowing", {
          name: tripData.tripName || i18n.t("yourBudget"),
        }),
      });
    } catch (error) {
      safeLogError(error);
      Toast.show({
        type: "error",
        text1: i18n.t("switchBudgetFailed"),
        text2: i18n.t("error2"),
      });
    }
    isSwitchingRef.current = false;
    setSwitchingTripId(null);
  }

  return { switchTrip, switchingTripId };
}
