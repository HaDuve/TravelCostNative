import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import uniqBy from "lodash.uniqby";

import { MAX_TRIPS_NONPREMIUM } from "../../confAppConstants";
import {
  Colors,
  CONTROL_HEIGHT,
  Pressed,
  scaled,
  Type,
} from "../../constants/theme";
import { useConfirmDiscard } from "../../hooks/useConfirmDiscard";
import { i18n } from "../../i18n/i18n";
import { AuthContext } from "../../store/auth-context";
import { ExpensesContext } from "../../store/expenses-context";
import { getMMKVObject, MMKV_KEYS, setMMKVObject } from "../../store/mmkv";
import { NetworkContext } from "../../store/network-context";
import {
  secureStoreGetItem,
  secureStoreSetItem,
} from "../../store/secure-storage";
import { TripContext, TripData } from "../../store/trip-context";
import { UserContext } from "../../store/user-context";
import { activateTrip } from "../../util/activate-trip";
import { getFormattedDate, toShortSpan } from "../../util/date";
import safeLogError from "../../util/error";
import {
  fetchTrip,
  getAllExpenses,
  getTravellers,
  putTravelerInTrip,
  storeTrip,
  storeTripHistory,
  updateTrip,
  updateTripHistory,
  updateUser,
} from "../../util/http";
import {
  countableTripsTowardNonPremiumLimit,
  deviceLocaleTripCurrency,
} from "../../util/implicit-default-trip";
import { controlWidthStyle, layoutFor } from "../../util/layout";
import { performLeaveTripUi } from "../../util/perform-leave-trip-ui";
import { promptLeaveTrip } from "../../util/prompt-leave-trip";
import { formatExpenseWithCurrency } from "../../util/string";
import { getTripData } from "../../util/trip";
import {
  buildTripFormSubmitData,
  countTripFormDays,
  findTripFormProblem,
  hasOptionalTripFormValues,
  resolveTripFormMode,
  shouldConfirmCurrencyChange,
  suggestTripFormAmount,
  tripToFormValues,
  type TripFormValues,
} from "../../util/trip-form";
import { updateTripNameInAllTripsCache } from "../../util/trip-summary-cache";
import { openPaywall } from "../../util/paywall";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import CurrencyPicker from "../Currency/CurrencyPicker";
import { alertDestructive } from "../Errors/Alert";
import Input from "../ManageExpense/Input";
import FreeLimitNotice from "../Premium/FreeLimitNotice";
import { isPremiumMember } from "../Premium/PremiumConstants";
import { inviteNomads } from "../ProfileOutput/ShareTrip";
import ActionRow from "../UI/ActionRow";
import DatePickerModal from "../UI/DatePickerModal";
import {
  FORM_ROW_INSET,
  FORM_ROW_SHORT_VALUE_START,
  FormCard,
  FormRow,
  FormStackedRow,
} from "../UI/FormCard";
import FormFooter from "../UI/FormFooter";
import InfoButton from "../UI/InfoButton";
import InfoModal from "../UI/InfoModal";
import LoadingBarOverlay from "../UI/LoadingBarOverlay";
import ModalForm from "../UI/ModalForm";
import ModalScreenHeader from "../UI/ModalScreenHeader";
import MoreOptionsToggle from "../UI/MoreOptionsToggle";
import NativeSwitch from "../UI/NativeSwitch";
import { sheetLeading } from "../../util/sheet-leading";

type BudgetField = "totalBudget" | "dailyBudget";

const TripForm = ({ navigation, route }) => {
  const tripCtx = useContext(TripContext);
  const authCtx = useContext(AuthContext);
  const userCtx = useContext(UserContext);
  const netCtx = useContext(NetworkContext);
  const expenseCtx = useContext(ExpensesContext);
  const layout = layoutFor(useWindowDimensions());
  const uid = authCtx.uid;

  const editedTripId = route.params?.tripId;
  const isEditing = !!editedTripId;
  const isActiveTrip = isEditing && tripCtx.tripid == editedTripId;

  const [values, setValues] = useState<TripFormValues>(() =>
    tripToFormValues(
      isActiveTrip ? tripCtx : {},
      deviceLocaleTripCurrency()
    )
  );
  const [isImplicitDefault, setIsImplicitDefault] = useState(
    isActiveTrip && tripCtx.isImplicitDefault === true
  );
  const [isOptionalOpen, setIsOptionalOpen] = useState(
    isActiveTrip && hasOptionalTripFormValues(values)
  );
  // The active trip is already in memory, any other one has to be fetched.
  const travellersRef = useRef(isActiveTrip ? tripCtx.travellers : null);
  const [loadState, setLoadState] = useState<"loading" | "failed" | "ready">(
    isEditing && !isActiveTrip ? "loading" : "ready"
  );
  const [invalidFields, setInvalidFields] = useState<(keyof TripFormValues)[]>(
    []
  );
  const [error, setError] = useState<string | null>(null);
  const [isAtFreeLimit, setIsAtFreeLimit] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const [hasEdits, setHasEdits] = useState(false);
  const hasEditsRef = useRef(false);
  // The budget field that can be worked out from what was just entered.
  const [suggestedField, setSuggestedField] = useState<BudgetField | null>(
    null
  );
  const [pickedCurrency, setPickedCurrency] = useState(values.tripCurrency);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [info, setInfo] = useState<"currency" | "dynamicBudget">("currency");
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  // Kept over retries, so a creation that failed halfway is finished instead
  // of started again.
  const createdTripIdRef = useRef<string | null>(null);

  const closeWithoutAsking = useConfirmDiscard(hasEdits);

  const formMode = resolveTripFormMode(route.params, { isImplicitDefault });
  const isPromote = formMode === "promote";

  const loadTrip = useCallback(async () => {
    try {
      const trip = await fetchTrip(editedTripId);
      if (!trip) throw new Error("trip not found");
      travellersRef.current = trip.travellers;
      if (!hasEditsRef.current) {
        const loadedValues = tripToFormValues(trip, deviceLocaleTripCurrency());
        setValues(loadedValues);
        setIsImplicitDefault(trip.isImplicitDefault === true);
        setIsOptionalOpen(hasOptionalTripFormValues(loadedValues));
      }
      setLoadState("ready");
    } catch (loadError) {
      safeLogError(loadError);
      setLoadState((state) => (state === "ready" ? state : "failed"));
    }
  }, [editedTripId]);

  useEffect(() => {
    if (editedTripId) void loadTrip();
  }, [editedTripId, loadTrip]);

  function showError(message: string) {
    setError(message);
    AccessibilityInfo.announceForAccessibility(message);
  }

  function changeValues(changed: Partial<TripFormValues>) {
    hasEditsRef.current = true;
    setHasEdits(true);
    setError(null);
    setInvalidFields((fields) => fields.filter((field) => !(field in changed)));
    setValues((current) => ({ ...current, ...changed }));
  }

  const activateDeps = () => ({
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

  function leaverOpenBalancesDeps() {
    return {
      activeTripId: tripCtx.tripid,
      activeExpenses: expenseCtx.expenses ?? [],
      activeTripCurrency: tripCtx.tripCurrency,
      activeIsPaidTimestamp: tripCtx.isPaidTimestamp,
      fallbackTripCurrency: values.tripCurrency,
      userNameFallback: userCtx.userName,
      getAllExpenses,
      fetchTrip,
    };
  }

  async function leaveAcceptHandler(leaverUid: string) {
    const performed = await performLeaveTripUi({
      tripid: editedTripId,
      uid: leaverUid,
      tripHistory: userCtx.tripHistory ?? [],
      getTravellers,
      openBalancesDeps: leaverOpenBalancesDeps(),
      leaveTrip: tripCtx.leaveTrip,
      removeFromTripHistoryLocal: userCtx.removeTripFromHistory,
      restoreTripHistoryLocal: userCtx.restoreTripHistory,
      activate: activateDeps(),
    });
    if (performed) closeWithoutAsking(() => navigation.pop());
  }

  async function leaveHandler() {
    const leaverUid = uid ?? (await secureStoreGetItem("uid"));
    if (!leaverUid) return;
    await promptLeaveTrip({
      isConnected: netCtx.isConnected && netCtx.strongConnection,
      tripid: editedTripId,
      uid: leaverUid,
      tripHistory: userCtx.tripHistory ?? [],
      activeTripId: tripCtx.tripid,
      getTravellers,
      openBalancesDeps: leaverOpenBalancesDeps(),
      onConfirm: () => {
        void leaveAcceptHandler(leaverUid);
      },
    });
  }

  async function saveEdits(tripData: TripData) {
    await updateTrip(editedTripId, tripData);
    updateTripNameInAllTripsCache(editedTripId, tripData.tripName);
    trackEvent(VexoEvents.TRIP_EDITED, { tripId: editedTripId });
    if (!isActiveTrip) return;

    // Only the metadata changed: roster and Expenses on screen stay as they
    // are, and so does the marker of the last settlement. The ledger is not
    // written back, or Expenses that arrived while saving would be lost.
    await activateTrip(editedTripId, {
      ...activateDeps(),
      uid,
      tripData: { ...tripCtx.getcurrentTrip(), ...tripData },
      getTravellers: async () => tripCtx.travellers,
      getAllExpenses: async () => expenseCtx.expenses,
      setExpenses: () => undefined,
      setExpensesCache: () => undefined,
    });
  }

  async function createTrip(tripData: TripData) {
    // stored online as a stringified array
    const currentCategories = getMMKVObject(MMKV_KEYS.CATEGORY_LIST);
    if (currentCategories)
      tripData.categories = JSON.stringify(currentCategories);

    if (createdTripIdRef.current) {
      await updateTrip(createdTripIdRef.current, tripData);
    } else {
      createdTripIdRef.current = await storeTrip(tripData, uid);
    }
    const tripid = createdTripIdRef.current;

    await putTravelerInTrip(tripid, { userName: userCtx.userName, uid });
    // if fresh store TripHistory else update TripHistory
    if (userCtx.freshlyCreated) {
      await storeTripHistory(uid, [tripid]);
    } else {
      await updateTripHistory(uid, tripid);
    }
    userCtx.setTripHistory(uniqBy([...(userCtx.tripHistory ?? []), tripid]));
    updateTripNameInAllTripsCache(tripid, tripData.tripName);

    // Secure + server + context mirrors + empty ledger via activateTrip.
    await activateTrip(tripid, {
      ...activateDeps(),
      uid,
      tripData: { ...tripData, tripid },
      getAllExpenses: async () => [],
      updateUser: async (userId, data) => {
        await updateUser(userId, {
          userName: userCtx.userName,
          currentTrip: data.currentTrip,
        });
      },
    });

    trackEvent(VexoEvents.TRIP_CREATED, {
      tripName: tripData.tripName,
      tripCurrency: tripData.tripCurrency,
      hasTotalBudget: !!tripData.totalBudget,
      hasDailyBudget: !!tripData.dailyBudget,
      isDynamicDailyBudget: tripData.isDynamicDailyBudget,
    });
  }

  const isLimitedByPremium = async () => {
    if (createdTripIdRef.current) return false;
    if (await isPremiumMember()) return false;
    const trips = await Promise.all(
      (userCtx.tripHistory ?? []).map(async (tripid) => {
        try {
          return await getTripData(tripid);
        } catch (tripError) {
          safeLogError(tripError);
          return null;
        }
      })
    );
    return countableTripsTowardNonPremiumLimit(trips) >= MAX_TRIPS_NONPREMIUM;
  };

  // Say it before the form is filled in, not after.
  const isAddingAnother = formMode === "addAnother";
  useEffect(() => {
    if (!isAddingAnother || userCtx.isPremium) {
      setIsAtFreeLimit(false);
      return;
    }
    let isCurrent = true;
    void isLimitedByPremium().then((isLimited) => {
      if (isCurrent) setIsAtFreeLimit(isLimited);
    });
    return () => {
      isCurrent = false;
    };
    // isLimitedByPremium is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAddingAnother, userCtx.isPremium]);

  /** Resolves to false when the paywall took over and nothing was saved. */
  async function saveOrShowPaywall(tripData: TripData): Promise<boolean> {
    if (isEditing) {
      await saveEdits(tripData);
      return true;
    }
    if (await isLimitedByPremium()) {
      openPaywall(navigation, "budget_limit");
      return false;
    }
    await createTrip(tripData);
    return true;
  }

  async function submitHandler() {
    if (isSavingRef.current) return;
    const tripData = buildTripFormSubmitData({
      ...values,
      mode: formMode,
      tripid: editedTripId,
      wasImplicitDefault: isImplicitDefault || isPromote,
    });

    const problem = findTripFormProblem(tripData);
    if (problem) {
      setInvalidFields(problem.fields);
      if (!problem.fields.includes("tripName")) setIsOptionalOpen(true);
      showError(i18n.t(problem.messageKey));
      return;
    }
    if (!netCtx.isConnected) {
      showError(i18n.t("checkConnectionError"));
      return;
    }

    setError(null);
    setIsSaving(true);
    isSavingRef.current = true;
    let isSaved = false;
    try {
      isSaved = await saveOrShowPaywall(tripData);
    } catch (saveError) {
      safeLogError(saveError);
      showError(i18n.t("tripFormSaveFailed"));
    }
    if (isSaved) {
      closeWithoutAsking(() => {
        if (isEditing) navigation.pop();
        else navigation.popTo("Home", { screen: "RecentExpenses" });
      });
      return;
    }
    setIsSaving(false);
    isSavingRef.current = false;
  }

  function pickCurrencyHandler() {
    const currency = pickedCurrency?.split(" ")[0];
    if (!currency || currency === values.tripCurrency) return;
    const apply = () => changeValues({ tripCurrency: currency });
    const needsConfirm = shouldConfirmCurrencyChange({
      isEditing,
      expenseCount: expenseCtx.expenses?.length ?? 0,
    });
    if (!needsConfirm) {
      apply();
      return;
    }
    alertDestructive(
      i18n.t("alertChangeHomeCurrencyTitle"),
      i18n.t("alertChangeHomeCurrencyMessage"),
      i18n.t("yes"),
      apply
    );
  }

  function pickDatesHandler(output: { startDate: Date; endDate: Date }) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsDatePickerOpen(false);
    changeValues({
      startDate: getFormattedDate(output.startDate),
      endDate: getFormattedDate(output.endDate),
    });
    setSuggestedField(values.totalBudget ? "dailyBudget" : "totalBudget");
  }

  function openInfo(topic: typeof info) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInfo(topic);
    setIsInfoOpen(true);
  }

  const title = {
    promote: i18n.t("tripFormTitlePromote"),
    addAnother: i18n.t("tripFormTitleAddAnother"),
    edit: i18n.t("tripFormTitleEdit"),
  }[formMode];

  const header = (
    <ModalScreenHeader
      title={title}
      leading={sheetLeading(navigation, route?.key, "close")}
      leadingTestID="trip-form-close"
      onLeadingPress={() => navigation.goBack()}
    />
  );

  if (loadState !== "ready") {
    return (
      <ModalForm>
        {header}
        {loadState === "loading" ? (
          <LoadingBarOverlay customText={i18n.t("loadingYourTrip")} />
        ) : (
          <View
            testID="trip-form-load-failed"
            style={[
              { padding: layout.space(3), gap: layout.space(3) },
              controlWidthStyle(layout),
            ]}
          >
            <Text accessibilityRole="alert" style={styles.loadFailed}>
              {i18n.t("tripFormLoadFailed")}
            </Text>
            <ActionRow
              testID="trip-form-retry"
              tier="primary"
              label={i18n.t("retry")}
              icon="refresh-outline"
              showChevron={false}
              onPress={() => {
                setLoadState("loading");
                void loadTrip();
              }}
            />
          </View>
        )}
      </ModalForm>
    );
  }

  const renderBudgetField = (field: BudgetField) => {
    const label = `${i18n.t(
      field === "totalBudget" ? "totalBudgetLabel" : "dailyBudgetLabel"
    )} ${values.tripCurrency}`;
    const other = field === "totalBudget" ? "dailyBudget" : "totalBudget";
    const suggestion =
      suggestedField === field && !values.isDynamicDailyBudget
        ? suggestTripFormAmount(field, values)
        : null;
    const invalid = invalidFields.includes(field);
    return (
      <View key={field}>
        <FormRow label={label} invalid={invalid} shortValue>
          <Input
            inputStyle={styles.rowInput}
            placeholder="0"
            textInputConfig={{
              testID: `trip-form-${field}`,
              accessibilityLabel: label,
              keyboardType: "decimal-pad",
              onChangeText: (amount: string) => {
                changeValues({ [field]: amount });
                setSuggestedField(other);
              },
              value: values[field],
            }}
            invalid={invalid}
          />
        </FormRow>
        {suggestion ? (
          <Pressable
            testID={`trip-form-suggest-${field}`}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.suggestion,
              pressed && Pressed.dim,
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              changeValues({ [field]: suggestion });
              setSuggestedField(null);
            }}
          >
            <Ionicons
              name="sparkles-outline"
              size={scaled(16)}
              color={Colors.brand2}
            />
            <Text style={styles.suggestionText}>
              {i18n.t(
                field === "totalBudget"
                  ? "tripFormUseTotal"
                  : "tripFormUseDaily",
                {
                  amount: formatExpenseWithCurrency(
                    Number(suggestion),
                    values.tripCurrency
                  ),
                  days: countTripFormDays(values),
                }
              )}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const dates =
    values.startDate && values.endDate
      ? toShortSpan(new Date(values.startDate), new Date(values.endDate))
      : null;

  return (
    <ModalForm>
      {header}
      <ScrollView
        style={styles.body}
        contentContainerStyle={{
          padding: layout.space(3),
          paddingBottom: layout.space(6),
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View
          pointerEvents={isSaving ? "none" : "auto"}
          // One column reads best at the width of a phone, also on an iPad.
          style={[{ gap: layout.space(3) }, controlWidthStyle(layout)]}
        >
          {isAtFreeLimit ? (
            <FreeLimitNotice
              source="budget_limit"
              text={i18n.t("freeLimitBudgets", {
                count: MAX_TRIPS_NONPREMIUM,
              })}
            />
          ) : null}

          <View>
            <Input
              label={i18n.t("tripNameLabel")}
              textInputConfig={{
                testID: "trip-form-name",
                accessibilityLabel: i18n.t("tripNameLabel"),
                onChangeText: (tripName: string) => changeValues({ tripName }),
                value: values.tripName,
              }}
              invalid={invalidFields.includes("tripName")}
              autoFocus={formMode !== "edit"}
            />
            {formMode === "addAnother" ? (
              <Text testID="trip-form-subtitle" style={styles.subtitle}>
                {i18n.t("tripFormSubtitleAddAnother")}
              </Text>
            ) : null}
          </View>

          <MoreOptionsToggle
            testID="trip-form-optional-toggle"
            label={i18n.t("tripFormOptionalDetails")}
            expanded={isOptionalOpen}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setIsOptionalOpen((isOpen) => !isOpen);
            }}
          />

          {isOptionalOpen ? (
            <FormCard testID="trip-form-optional-section">
              <FormRow
                label={i18n.t("infoHomeCurrencyTitle")}
                invalid={invalidFields.includes("tripCurrency")}
                // The value is a currency code, and "Devise du domicile" is long.
                shortValue
                labelAction={
                  <InfoButton
                    testID="trip-form-currency-info"
                    accessibilityLabel={i18n.t("infoHomeCurrencyTitle")}
                    onPress={() => openInfo("currency")}
                  />
                }
              >
                <CurrencyPicker
                  variant="row"
                  shortValue
                  placeholder={values.tripCurrency}
                  countryValue={pickedCurrency?.split(" ")[0] || ""}
                  setCountryValue={setPickedCurrency}
                  onChangeValue={pickCurrencyHandler}
                  valid={!invalidFields.includes("tripCurrency")}
                />
              </FormRow>

              {renderBudgetField("totalBudget")}
              {values.isDynamicDailyBudget
                ? null
                : renderBudgetField("dailyBudget")}

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>
                  {i18n.t("tripFormDynamicLabel")}
                </Text>
                <InfoButton
                  testID="trip-form-dynamic-info"
                  accessibilityLabel={i18n.t("infoDynamicBudgetTitle")}
                  onPress={() => openInfo("dynamicBudget")}
                />
                <NativeSwitch
                  testID="trip-form-dynamic"
                  accessibilityLabel={i18n.t("tripFormDynamicLabel")}
                  value={values.isDynamicDailyBudget}
                  onValueChange={(isDynamicDailyBudget) =>
                    changeValues({
                      isDynamicDailyBudget,
                      // Something to go by until the first Expense adapts it.
                      dailyBudget:
                        values.dailyBudget ||
                        (suggestTripFormAmount("dailyBudget", values) ?? ""),
                    })
                  }
                />
              </View>

              <FormStackedRow
                testID="trip-form-dates"
                label={i18n.t("datePickerLabel")}
                value={dates ?? i18n.t("tripFormAddDates")}
                isPlaceholder={!dates}
                icon="calendar-outline"
                invalid={invalidFields.includes("endDate")}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsDatePickerOpen(true);
                }}
              />
            </FormCard>
          ) : null}

          {isEditing ? (
            <View style={{ marginTop: layout.space(2), gap: layout.space(2) }}>
              <ActionRow
                testID="trip-form-share"
                label={i18n.t("inviteTraveller")}
                icon="share-outline"
                showChevron={false}
                style={styles.action}
                onPress={() =>
                  void inviteNomads(
                    navigation,
                    editedTripId,
                    travellersRef.current
                  )
                }
              />
              {!isPromote && (userCtx.tripHistory?.length ?? 0) > 1 ? (
                <ActionRow
                  testID="trip-form-leave"
                  tier="destructive"
                  label={i18n.t("leaveTrip")}
                  icon="exit-outline"
                  showChevron={false}
                  // The way out of the budget stands apart from what is
                  // done with it.
                  style={[styles.action, { marginTop: layout.space(3) }]}
                  onPress={() => void leaveHandler()}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>
      <FormFooter
        label={i18n.t(isEditing ? "saveChanges" : "tripFormCreate")}
        onPress={() => void submitHandler()}
        isBusy={isSaving}
        error={error}
        actionTestID={isEditing ? "trip-form-save" : "trip-form-confirm"}
        errorTestID="trip-form-error"
        busyTestID="trip-form-saving"
      />
      <DatePickerModal
        title={i18n.t("datePickerLabel")}
        showDatePickerRange={isDatePickerOpen}
        startDate={values.startDate}
        endDate={values.endDate}
        onCancelRange={() => setIsDatePickerOpen(false)}
        onConfirmRange={pickDatesHandler}
      />
      <InfoModal
        isVisible={isInfoOpen}
        title={i18n.t(
          info === "currency"
            ? "infoHomeCurrencyTitle"
            : "infoDynamicBudgetTitle"
        )}
        text={i18n.t(
          info === "currency" ? "infoHomeCurrencyText" : "infoDynamicBudgetText"
        )}
        onClose={() => setIsInfoOpen(false)}
      />
    </ModalForm>
  );
};

export default TripForm;

TripForm.propTypes = {
  navigation: PropTypes.object,
  route: PropTypes.object,
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  loadFailed: {
    ...Type.callout,
  },
  subtitle: {
    ...Type.footnote,
    color: Colors.ink3,
    marginTop: 6,
    marginLeft: 4,
  },
  /** A text field inside a row of the card: no well of its own, value on the right. */
  rowInput: {
    ...Type.numeric,
    minHeight: CONTROL_HEIGHT,
    paddingLeft: FORM_ROW_SHORT_VALUE_START,
    paddingRight: FORM_ROW_INSET,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: "transparent",
    textAlign: "right",
    fontSize: scaled(16),
  },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: FORM_ROW_INSET,
    paddingBottom: 10,
  },
  suggestionText: {
    ...Type.footnoteStrong,
    color: Colors.brand2,
    flex: 1,
  },
  switchRow: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingLeft: FORM_ROW_INSET,
    paddingRight: 14,
  },
  switchLabel: {
    ...Type.callout,
    flex: 1,
  },
  action: {
    marginBottom: 0,
  },
});
