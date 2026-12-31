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
import { GlobalStyles } from "../../constants/styles";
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
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import { activateTrip } from "../../util/activate-trip";
import { getFormattedDate, toShortFormat } from "../../util/date";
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
import { layoutFor } from "../../util/layout";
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
import FormFooter from "../UI/FormFooter";
import InfoButton from "../UI/InfoButton";
import InfoModal from "../UI/InfoModal";
import LoadingBarOverlay from "../UI/LoadingBarOverlay";
import ModalForm from "../UI/ModalForm";
import ModalScreenHeader from "../UI/ModalScreenHeader";
import NativeSwitch from "../UI/NativeSwitch";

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
      leading="close"
      leadingTestID="trip-form-close"
      onLeadingPress={() => navigation.goBack()}
    />
  );

  if (loadState !== "ready") {
    return (
      <ModalForm>
        {header}
        {loadState === "loading" ? (
          <LoadingBarOverlay
            customText={i18n.t("loadingYourTrip")}
            containerStyle={shadowRegressionStyles.toastSurface}
          />
        ) : (
          <View
            testID="trip-form-load-failed"
            style={{ padding: layout.space(4), gap: layout.space(3) }}
          >
            <Text
              accessibilityRole="alert"
              style={[styles.text, { fontSize: layout.type(16) }]}
            >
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

  const inputStyle = [styles.input, { fontSize: layout.type(18) }];
  const labelStyle = [styles.label, { fontSize: layout.type(13) }];

  const renderBudgetField = (field: BudgetField) => {
    const label = `${i18n.t(
      field === "totalBudget" ? "totalBudgetLabel" : "dailyBudgetLabel"
    )} ${values.tripCurrency}`;
    const other = field === "totalBudget" ? "dailyBudget" : "totalBudget";
    const suggestion =
      suggestedField === field && !values.isDynamicDailyBudget
        ? suggestTripFormAmount(field, values)
        : null;
    return (
      <View>
        <Input
          label={label}
          style={styles.field}
          inputStyle={inputStyle}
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
          invalid={invalidFields.includes(field)}
        />
        {suggestion ? (
          <Pressable
            testID={`trip-form-suggest-${field}`}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.textButton,
              pressed && GlobalStyles.pressed,
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              changeValues({ [field]: suggestion });
              setSuggestedField(null);
            }}
          >
            <Text style={[styles.link, { fontSize: layout.type(15) }]}>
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
      ? `${toShortFormat(new Date(values.startDate))} – ${toShortFormat(
          new Date(values.endDate)
        )}`
      : null;

  return (
    <ModalForm>
      {header}
      <ScrollView
        style={styles.body}
        contentContainerStyle={{
          paddingHorizontal: layout.space(4),
          paddingBottom: layout.space(5),
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View
          pointerEvents={isSaving ? "none" : "auto"}
          style={{ gap: layout.space(3) }}
        >
          {isAtFreeLimit ? (
            <FreeLimitNotice
              source="budget_limit"
              text={i18n.t("freeLimitBudgets", {
                count: MAX_TRIPS_NONPREMIUM,
              })}
            />
          ) : null}
          {formMode === "addAnother" ? (
            <Text
              testID="trip-form-subtitle"
              style={[styles.subtitle, { fontSize: layout.type(15) }]}
            >
              {i18n.t("tripFormSubtitleAddAnother")}
            </Text>
          ) : null}

          <Input
            label={i18n.t("tripNameLabel")}
            style={styles.field}
            inputStyle={inputStyle}
            textInputConfig={{
              testID: "trip-form-name",
              accessibilityLabel: i18n.t("tripNameLabel"),
              onChangeText: (tripName: string) => changeValues({ tripName }),
              value: values.tripName,
            }}
            invalid={invalidFields.includes("tripName")}
            autoFocus={formMode !== "edit"}
          />

          <Pressable
            testID="trip-form-optional-toggle"
            accessibilityRole="button"
            accessibilityState={{ expanded: isOptionalOpen }}
            style={({ pressed }) => [
              styles.optionalToggle,
              pressed && GlobalStyles.pressed,
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setIsOptionalOpen((isOpen) => !isOpen);
            }}
          >
            <Text style={[styles.link, { fontSize: layout.type(16) }]}>
              {i18n.t("tripFormOptionalDetails")}
            </Text>
            <Ionicons
              name={isOptionalOpen ? "chevron-up" : "chevron-down"}
              size={layout.type(18)}
              color={GlobalStyles.colors.primary700}
            />
          </Pressable>

          {isOptionalOpen ? (
            <View
              testID="trip-form-optional-section"
              style={{ gap: layout.space(3) }}
            >
              <View>
                <View style={styles.labelRow}>
                  <Text style={labelStyle}>
                    {i18n.t("infoHomeCurrencyTitle")}
                  </Text>
                  <InfoButton
                    testID="trip-form-currency-info"
                    accessibilityLabel={i18n.t("infoHomeCurrencyTitle")}
                    onPress={() => openInfo("currency")}
                  />
                </View>
                <CurrencyPicker
                  placeholder={values.tripCurrency}
                  countryValue={pickedCurrency?.split(" ")[0] || ""}
                  setCountryValue={setPickedCurrency}
                  onChangeValue={pickCurrencyHandler}
                  valid={!invalidFields.includes("tripCurrency")}
                  isPlain
                />
              </View>

              {renderBudgetField("totalBudget")}
              {values.isDynamicDailyBudget
                ? null
                : renderBudgetField("dailyBudget")}

              <View style={styles.switchRow}>
                <Text
                  style={[
                    styles.text,
                    styles.switchLabel,
                    { fontSize: layout.type(15) },
                  ]}
                >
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

              <View>
                <Text style={labelStyle}>{i18n.t("datePickerLabel")}</Text>
                <Pressable
                  testID="trip-form-dates"
                  accessibilityRole="button"
                  accessibilityLabel={`${i18n.t("datePickerLabel")}, ${
                    dates ?? i18n.t("tripFormAddDates")
                  }`}
                  style={({ pressed }) => [
                    styles.dateRow,
                    invalidFields.includes("endDate") && styles.dateRowInvalid,
                    pressed && GlobalStyles.pressed,
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setIsDatePickerOpen(true);
                  }}
                >
                  <Text
                    style={[
                      dates ? styles.text : styles.link,
                      { fontSize: layout.type(18) },
                    ]}
                  >
                    {dates ?? i18n.t("tripFormAddDates")}
                  </Text>
                  <Ionicons
                    name="calendar-outline"
                    size={layout.type(22)}
                    color={GlobalStyles.colors.primary700}
                  />
                </Pressable>
              </View>
            </View>
          ) : null}

          {isEditing ? (
            <View style={{ marginTop: layout.space(3) }}>
              <ActionRow
                testID="trip-form-share"
                label={i18n.t("inviteTraveller")}
                icon="share-outline"
                showChevron={false}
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
        showDatePickerRange={isDatePickerOpen}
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
  text: {
    color: GlobalStyles.colors.textColor,
  },
  subtitle: {
    color: GlobalStyles.colors.gray700,
  },
  label: {
    color: GlobalStyles.colors.textColor,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  field: {
    marginHorizontal: 0,
    marginVertical: 0,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 0,
    backgroundColor: "transparent",
    textAlign: "left",
  },
  link: {
    color: GlobalStyles.colors.primary700,
    fontWeight: "600",
  },
  textButton: {
    minHeight: 44,
    justifyContent: "center",
  },
  optionalToggle: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  switchRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  switchLabel: {
    flex: 1,
  },
  dateRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: GlobalStyles.colors.gray700,
  },
  dateRowInvalid: {
    borderBottomColor: GlobalStyles.colors.error500,
  },
});
