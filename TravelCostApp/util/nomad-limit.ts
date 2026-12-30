import { useContext, useEffect } from "react";

import { isPremiumMember } from "../components/Premium/PremiumConstants";
import { MAX_TRAVELLERS_NONPREMIUM } from "../confAppConstants";
import { AuthContext } from "../store/auth-context";
import { NetworkContext } from "../store/network-context";
import { UserContext } from "../store/user-context";
import { hasPremiumTraveller, putPremiumTraveller } from "./http";
import { hasPremium } from "./paywall";
import {
  premiumMoments,
  savePremiumMoments,
  useCustomerInfo,
} from "./premium-moments";
import type { Traveller } from "./traveler";

/** Whether the next Traveller would be one more than a free Trip takes. */
export function isRosterFull(travellers?: Traveller[] | null): boolean {
  return (travellers?.length ?? 0) >= MAX_TRAVELLERS_NONPREMIUM;
}

/** One Traveller with Premium opens a full Trip for everyone. Throws without an answer. */
export async function needsPremiumToGrow(tripid: string): Promise<boolean> {
  if (await isPremiumMember()) return false;
  return !(await hasPremiumTraveller(tripid));
}

/** Notes on every Trip of this User whether they have Premium, once per change. */
async function syncPremiumTrips(
  uid: string,
  tripHistory: string[],
  isPremium: boolean,
) {
  const marks = () => premiumMoments().premiumTrips ?? [];
  const markOf = (tripid: string) => `${tripid}/${uid}`;
  for (const tripid of tripHistory) {
    const mark = markOf(tripid);
    if (marks().includes(mark) === isPremium) continue;
    if (!(await putPremiumTraveller(tripid, uid, isPremium))) continue;
    const others = marks().filter((other) => other !== mark);
    savePremiumMoments({
      premiumTrips: isPremium ? [...others, mark] : others,
    });
  }
}

/** Other Travellers cannot see who has Premium, so each one says it on their Trips. */
export function useSyncPremiumTrips() {
  const { uid } = useContext(AuthContext);
  const { isConnected } = useContext(NetworkContext);
  const { isPremium, tripHistory } = useContext(UserContext);
  const info = useCustomerInfo();
  // Unknown until the App Store answers: no answer is not "Premium ended".
  const isPremiumNow = isPremium || (info ? hasPremium(info) : null);
  const tripids = (tripHistory ?? []).join(",");
  useEffect(() => {
    if (!uid || !isConnected || !tripids || isPremiumNow === null) return;
    void syncPremiumTrips(uid, tripids.split(","), isPremiumNow);
  }, [uid, isConnected, tripids, isPremiumNow]);
}
