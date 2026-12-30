import React, { useCallback, useContext, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import uniqBy from "lodash.uniqby";
import Toast from "react-native-toast-message";

import FreeLimitNotice from "../components/Premium/FreeLimitNotice";
import FormFooter from "../components/UI/FormFooter";
import ModalForm from "../components/UI/ModalForm";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import { MAX_TRAVELLERS_NONPREMIUM } from "../confAppConstants";
import { GlobalStyles } from "../constants/styles";
import { i18n } from "../i18n/i18n";
import { AuthContext } from "../store/auth-context";
import { ExpensesContext } from "../store/expenses-context";
import { MMKV_KEYS, setMMKVObject } from "../store/mmkv";
import { NetworkContext } from "../store/network-context";
import {
  secureStoreGetItem,
  secureStoreSetItem,
} from "../store/secure-storage";
import { TripContext } from "../store/trip-context";
import { UserContext } from "../store/user-context";
import { activateTrip } from "../util/activate-trip";
import safeLogError from "../util/error";
import {
  deleteTrip,
  ensureTripMembership,
  fetchTrip,
  getAllExpenses,
  getTravellers,
  lookUpTripName,
  putTravelerInTrip,
  removeTripMembership,
  storeTripHistory,
  updateTrip,
  updateTripHistory,
  updateUser,
} from "../util/http";
import {
  applyJoinImplicitDefaultCleanup,
  resolveJoinImplicitDefaultDecision,
} from "../util/join-implicit-default";
import { layoutFor } from "../util/layout";
import { isRosterFull, needsPremiumToGrow } from "../util/nomad-limit";
import { parseInviteTripId } from "../util/trip-invite";
import { VexoEvents } from "../util/vexo-constants";
import { trackEvent } from "../util/vexo-tracking";

interface JoinTripProps {
  route: { params?: { id?: string } };
  navigation: any;
}

type InvitedTrip = { tripid: string; tripName: string };

/**
 * Join a Trip from an invite: paste it, see which budget it is, join.
 * A join link (route.params.id) skips the pasting.
 */
const JoinTrip = ({ navigation, route }: JoinTripProps) => {
  const linkedTripId = route.params?.id;
  const layout = layoutFor(useWindowDimensions());
  const userCtx = useContext(UserContext);
  const { uid } = useContext(AuthContext);
  const tripCtx = useContext(TripContext);
  const { isConnected } = useContext(NetworkContext);
  const expenseCtx = useContext(ExpensesContext);

  const [invite, setInvite] = useState(linkedTripId ?? "");
  const [invitedTrip, setInvitedTrip] = useState<InvitedTrip | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFull, setIsFull] = useState(false);
  const [isBusy, setIsBusy] = useState(!!linkedTripId);

  const showError = useCallback((message: string) => {
    setError(message);
    AccessibilityInfo.announceForAccessibility(message);
  }, []);

  const findTrip = useCallback(
    async (text: string) => {
      const tripid = parseInviteTripId(text);
      if (!tripid) {
        showError(i18n.t("joinInviteInvalid"));
        return;
      }
      setError(null);
      setIsBusy(true);
      try {
        const tripName = await lookUpTripName(tripid);
        if (tripName === null) showError(i18n.t("joinInviteNotFound"));
        else setInvitedTrip({ tripid, tripName });
      } catch (lookupError) {
        safeLogError(lookupError);
        showError(i18n.t("checkConnectionError"));
      }
      setIsBusy(false);
    },
    [showError]
  );

  useEffect(() => {
    if (linkedTripId) void findTrip(linkedTripId);
  }, [findTrip, linkedTripId]);

  async function joinTrip({ tripid, tripName }: InvitedTrip) {
    if (!isConnected) {
      showError(i18n.t("checkConnectionError"));
      return;
    }

    const previousActiveTripId = tripCtx.tripid;
    const previousWasImplicit = tripCtx.isImplicitDefault === true;
    const previousExpenseCount = expenseCtx.expenses?.length ?? 0;
    let tripHistory = userCtx.tripHistory ?? [];

    setError(null);
    setIsFull(false);
    setIsBusy(true);
    try {
      // Membership grants read access to the trip; write it before any read.
      if (!(await ensureTripMembership(tripid, uid))) {
        throw new Error("could not join trip");
      }

      const travellers = await getTravellers(tripid);
      const isOnRoster = travellers?.some(
        (traveller) =>
          traveller.uid === uid || traveller.userName === userCtx.userName
      );
      if (
        !isOnRoster &&
        isRosterFull(travellers) &&
        (await needsPremiumToGrow(tripid))
      ) {
        await removeTripMembership(tripid, uid);
        setIsFull(true);
        showError(i18n.t("joinFull"));
        setIsBusy(false);
        return;
      }

      // if fresh store history else update
      if (userCtx.freshlyCreated) {
        await storeTripHistory(uid, [tripid]);
      } else {
        await updateTripHistory(uid, tripid);
      }
      tripHistory = uniqBy([...tripHistory, tripid]);
      userCtx.setTripHistory(tripHistory);

      // only put traveller in trip if not already in trip
      if (
        !travellers?.some(
          (traveller) => traveller.userName === userCtx.userName
        )
      ) {
        await putTravelerInTrip(tripid, {
          uid: uid,
          userName: userCtx.userName,
        });
      }

      await activateTrip(tripid, {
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
      await userCtx.loadCatListFromAsyncInCtx(tripid);
    } catch (joinError) {
      safeLogError(joinError);
      // Every step above can run again, so the button simply stays usable.
      showError(i18n.t("joinFailed"));
      setIsBusy(false);
      return;
    }

    try {
      const joinDecision = resolveJoinImplicitDefaultDecision({
        activeTripId: previousActiveTripId,
        isImplicitDefault: previousWasImplicit,
        expenseCount: previousExpenseCount,
        joinedTripId: tripid,
        promotedTripName: i18n.t("myBudgetAutoName"),
      });
      await applyJoinImplicitDefaultCleanup(joinDecision, {
        uid,
        tripHistory,
        updateTrip,
        deleteTrip,
        storeTripHistory,
        setTripHistory: userCtx.setTripHistory,
      });
    } catch (cleanupError) {
      // The User is in: a leftover empty budget is no reason to say otherwise.
      safeLogError(cleanupError);
    }

    trackEvent(VexoEvents.TRIP_JOINED, { tripId: tripid, tripName });
    Toast.show({
      type: "success",
      text1: i18n.t("leaveTripNowShowing", {
        name: tripName || i18n.t("unnamedBudget"),
      }),
    });
    navigation.popTo("Home", { screen: "RecentExpenses" });
  }

  return (
    <ModalForm>
      <ModalScreenHeader
        title={i18n.t("joinBudget")}
        leading="close"
        leadingTestID="join-trip-close"
        onLeadingPress={() => navigation.goBack()}
      />
      <ScrollView
        style={styles.body}
        contentContainerStyle={{
          paddingHorizontal: layout.space(4),
          paddingTop: layout.space(3),
          paddingBottom: layout.space(5),
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {invitedTrip ? (
          <>
            <Text style={[styles.label, { fontSize: layout.type(15) }]}>
              {i18n.t("joinInvitedTo")}
            </Text>
            <Text
              testID="join-trip-name"
              accessibilityRole="header"
              style={[
                styles.tripName,
                { fontSize: layout.type(28), marginTop: layout.space(1) },
              ]}
            >
              {invitedTrip.tripName || i18n.t("unnamedBudget")}
            </Text>
            <Pressable
              testID="join-trip-other-invite"
              accessibilityRole="button"
              disabled={isBusy}
              style={({ pressed }) => [
                styles.otherInvite,
                { marginTop: layout.space(2) },
                pressed && GlobalStyles.pressed,
              ]}
              onPress={() => {
                setInvitedTrip(null);
                setIsFull(false);
                setInvite("");
                setError(null);
              }}
            >
              <Text
                style={[styles.otherInviteText, { fontSize: layout.type(15) }]}
              >
                {i18n.t("joinOtherInvite")}
              </Text>
            </Pressable>
            {isFull ? (
              <View style={{ marginTop: layout.space(3) }}>
                <FreeLimitNotice
                  source="nomad_limit"
                  text={i18n.t("freeLimitNomads", {
                    count: MAX_TRAVELLERS_NONPREMIUM,
                  })}
                />
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Text style={[styles.label, { fontSize: layout.type(15) }]}>
              {i18n.t("joinInviteLabel")}
            </Text>
            <TextInput
              testID="join-trip-invite"
              accessibilityLabel={i18n.t("joinInviteLabel")}
              style={[
                styles.input,
                { fontSize: layout.type(18), marginTop: layout.space(1) },
              ]}
              value={invite}
              onChangeText={(text) => {
                setInvite(text);
                setError(null);
              }}
              multiline
              autoFocus={!linkedTripId}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect={false}
              smartInsertDelete={false}
              editable={!isBusy}
            />
          </>
        )}
      </ScrollView>
      <FormFooter
        label={i18n.t(invitedTrip ? "joinBudget" : "joinFindBudget")}
        icon={invitedTrip ? "people-outline" : "search-outline"}
        onPress={() =>
          void (invitedTrip ? joinTrip(invitedTrip) : findTrip(invite))
        }
        isBusy={isBusy}
        disabled={!invitedTrip && !invite.trim()}
        error={error}
        actionTestID={invitedTrip ? "join-trip-confirm" : "join-trip-find"}
        errorTestID="join-trip-error"
        busyTestID="join-trip-busy"
      />
    </ModalForm>
  );
};

export default JoinTrip;

JoinTrip.propTypes = {
  navigation: PropTypes.object.isRequired,
  route: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  label: {
    color: GlobalStyles.colors.gray700,
  },
  input: {
    minHeight: 48,
    maxHeight: 220,
    paddingVertical: 12,
    color: GlobalStyles.colors.textColor,
    borderBottomWidth: 1,
    borderBottomColor: GlobalStyles.colors.primary700,
  },
  tripName: {
    color: GlobalStyles.colors.textColor,
    fontWeight: "700",
  },
  otherInvite: {
    minHeight: 44,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  otherInviteText: {
    color: GlobalStyles.colors.primary700,
    fontWeight: "600",
  },
});
