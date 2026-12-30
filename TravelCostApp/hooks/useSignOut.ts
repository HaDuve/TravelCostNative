import { useContext } from "react";

import { asyncStoreSafeClear } from "../store/async-storage";
import { AuthContext } from "../store/auth-context";
import { ExpensesContext } from "../store/expenses-context";
import { TripContext } from "../store/trip-context";
import { UserContext } from "../store/user-context";

/** Clears everything this User left on the device and shows the login screen. */
export function useSignOut() {
  const authCtx = useContext(AuthContext);
  const userCtx = useContext(UserContext);
  const tripCtx = useContext(TripContext);
  const expCtx = useContext(ExpensesContext);

  return async function signOut() {
    await tripCtx.setCurrentTrip("reset", null);
    expCtx.setExpenses([]);
    userCtx.setTripHistory([]);
    await userCtx.setUserName("");
    await asyncStoreSafeClear();
    authCtx.logout(tripCtx.tripid);
  };
}
