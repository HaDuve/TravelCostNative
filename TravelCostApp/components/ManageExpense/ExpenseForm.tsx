import React, {
  useState,
  useContext,
  useEffect,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import * as Haptics from "expo-haptics";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import Input from "./Input";
import { getFormattedDate } from "../../util/date";
import {
  Colors,
  CONTROL_HEIGHT,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";
import { AuthContext } from "../../store/auth-context";
import { UserContext } from "../../store/user-context";
import {
  DEFAULTCATEGORIES,
  getCatLocalized,
  getCatSymbol,
} from "../../util/category";
import { categoryColor } from "../../util/category-color";
import { formatExpenseWithCurrency } from "../../util/string";
import DropDownPicker from "react-native-dropdown-picker";
// import CurrencyPicker from "react-native-currency-picker";
import { TripContext } from "../../store/trip-context";
import {
  calcSplitList,
  recalcSplitsWithEditOrder,
  resetEditOrder,
  splitAmountDisplayValue,
  splitType,
  splitTypesDropdown,
  travellerToDropdown,
  validateSplitList,
  validateSplitListWithEditOrder,
} from "../../util/split";
import { useSplitEditor } from "../../hooks/useSplitEditor";
import { useRangedMode } from "../../hooks/useRangedMode";
import { useExpenseFx } from "../../hooks/useExpenseFx";
import { useExpenseFormInputs } from "../../hooks/useExpenseFormInputs";
import {
  countryLabelForPicker,
  resolveDefaultNewExpenseCountry,
  resolveDefaultNewExpenseCurrency,
  resolveLoadedLastCountryIfStale,
  resolveLoadedLastCurrencyIfStale,
} from "../../util/expense-form-inputs";
import { useCategoryAutomap } from "../../hooks/useCategoryAutomap";
import {
  buildExpenseData,
  buildFastExpenseData,
  validateExpenseData,
  type ExpenseFormSnapshot,
  type ExpenseFormSubmitPayload,
} from "../../util/expense-form-submit";
import type { ExpenseFormInputsState } from "../../util/expense-form-inputs";
import {
  applyModalFlowEffects,
  MODAL_FLOW_ADD_TRAVELLER,
  MODAL_FLOW_DEFER_MS,
  MODAL_FLOW_STATE,
  modalFlowReducer,
  type ModalFlowState,
} from "../../util/modal-flow-reducer";
import { Traveller } from "../../util/traveler";
import { travellerUserNames } from "../../util/normalize-travellers";

import { i18n } from "../../i18n/i18n";

import CurrencyPicker from "../Currency/CurrencyPicker";
import { expenseFormLocalPriceHint } from "../../util/expense-form-local-price-hint";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { DateTime } from "luxon";
import DatePickerModal from "../UI/DatePickerModal";
import { pickerFieldProps, pickerModalProps } from "../UI/picker-modal";
import DatePickerContainer from "../UI/DatePickerContainer";
import ActionRow from "../UI/ActionRow";
import Avatar from "../UI/Avatar";
import { FormCard, FormRow, FORM_ROW_INSET } from "../UI/FormCard";
import FormFooter from "../UI/FormFooter";
import IconChip from "../UI/IconChip";
import ModalForm from "../UI/ModalForm";
import ModalScreenHeader from "../UI/ModalScreenHeader";
import MoreOptionsToggle from "../UI/MoreOptionsToggle";
import RoundIconButton from "../UI/RoundIconButton";
import SegmentedControl from "../UI/SegmentedControl";
import { isRunningOnMac } from "../../util/device";
import {
  DuplicateOption,
  ExpenseData,
  isPaidString,
  getEffectivePaidBack,
} from "../../util/expense";
import {
  applyDraftToForm,
  summarizeDraftChanges,
  toExpenseDraft,
} from "../../util/expense-form-draft";
import {
  buildRangedDuplOrSplitPromptString,
  countInclusiveDaysInRange,
  type RangedPromptValues,
} from "../../util/expense-form-range";
import { NetworkContext } from "../../store/network-context";
import { SettingsContext } from "../../store/settings-context";
import Autocomplete from "../UI/Autocomplete";
import { ExpensesContext } from "../../store/expenses-context";
import { getCurrencySymbol } from "../../util/currencySymbol";
import { secureStoreSetItem } from "../../store/secure-storage";
import { Toast } from "react-native-toast-message/lib/src/Toast";
import SettingsSwitch from "../UI/SettingsSwitch";
import CountryPicker from "../Currency/CountryPicker";
import {
  getMMKVObject,
  setExpenseCat,
  getExpenseCat,
  setExpenseDraft,
  getExpenseDraft,
  clearExpenseDraft,
  IDCat,
  clearExpenseCat,
  MMKV_KEYS,
} from "../../store/mmkv";
import ExpenseCountryFlag from "../ExpensesOutput/ExpenseCountryFlag";
import { Platform } from "react-native";
import FreeLimitNotice from "../Premium/FreeLimitNotice";
import { isPremiumMember } from "../Premium/PremiumConstants";
import { MAX_EXPENSES_PERTRIP_NONPREMIUM } from "../../confAppConstants";
import { controlWidthStyle } from "../../util/layout";
import { useLayoutProfile } from "../../store/layout-context";
import ResponsiveGrid from "../layout/ResponsiveGrid";
import { ControlFrame } from "../layout/ContentFrame";
import { callDebounced } from "../Hooks/useDebounce";
import { NavigationProp } from "@react-navigation/native";
import { freeExpensesToWarnAbout, openPaywall } from "../../util/paywall";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";

const splitTypes: { [key: string]: splitType } & {
  EQUAL: splitType;
  EXACT: splitType;
  PERCENT: splitType;
  SELF: splitType;
} = {
  EQUAL: "EQUAL",
  EXACT: "EXACT",
  PERCENT: "PERCENT",
  SELF: "SELF",
} as const;

export type ExpenseFormProps = {
  onCancel: () => void;
  /**
   * How the form is left: with the X where it is the first sheet above the
   * tabs, with the chevron where it followed another sheet, like the one
   * that picks the category.
   */
  leading?: "close" | "back";
  onSubmit: (expenseData: ExpenseFormSubmitPayload) => Promise<void>;
  submitButtonLabel: string;
  isEditing: boolean;
  defaultValues?: ExpenseData;
  pickedCat: string;
  navigation: NavigationProp<any>;
  editedExpenseId: string;
  newCat: boolean;
  iconName: string;
  dateISO: string;
  /** Editing only: shows the delete button in the header. */
  onDelete?: () => void;
};

const ExpenseForm: React.FC<ExpenseFormProps> = ({
  onCancel,
  leading = "close",
  onSubmit,
  submitButtonLabel,
  isEditing,
  defaultValues,
  pickedCat,
  navigation,
  editedExpenseId,
  newCat,
  iconName,
  dateISO,
  onDelete,
}) => {
  // set context
  const authCtx = useContext(AuthContext);
  const userCtx = useContext(UserContext);
  const tripCtx = useContext(TripContext);
  const netCtx = useContext(NetworkContext);
  const expCtx = useContext(ExpensesContext);
  const { settings } = useContext(SettingsContext);
  const layout = useLayoutProfile();
  const hideSpecial = settings.hideSpecialExpenses;
  const alwaysShowAdvancedSetting = settings.alwaysShowAdvanced || isEditing;
  const editingValues = defaultValues;

  // Helper function to get most recent valid expense from current trip for defaults
  const getMostRecentTripExpense = useCallback(() => {
    if (!expCtx.expenses || expCtx.expenses.length === 0) {
      return null;
    }

    // Find the most recent expense with valid currency and country data
    for (const expense of expCtx.expenses) {
      if (
        expense.currency &&
        expense.currency.trim() !== "" &&
        expense.country &&
        expense.country.trim() !== ""
      ) {
        return expense;
      }
    }

    // If no expense has both currency and country, return the most recent one
    return expCtx.expenses[0] || null;
  }, [expCtx.expenses]);

  const mostRecentExpense = getMostRecentTripExpense();

  const defaultNewExpenseCurrency = useMemo(
    () =>
      isEditing && editingValues
        ? editingValues.currency
        : resolveDefaultNewExpenseCurrency({
            lastCurrency: userCtx.lastCurrency,
            tripCurrency: tripCtx.tripCurrency,
            mostRecentExpenseCurrency: mostRecentExpense?.currency,
          }),
    [
      isEditing,
      editingValues?.currency,
      mostRecentExpense?.currency,
      tripCtx.tripCurrency,
      userCtx.lastCurrency,
    ]
  );

  const defaultNewExpenseCountry = useMemo(
    () =>
      isEditing && editingValues
        ? editingValues.country
        : resolveDefaultNewExpenseCountry({
            lastCountry: userCtx.lastCountry,
            mostRecentExpenseCountry: mostRecentExpense?.country,
          }),
    [
      isEditing,
      editingValues?.country,
      mostRecentExpense?.country,
      userCtx.lastCountry,
    ]
  );

  const currencyPlaceholder =
    isEditing && editingValues
      ? editingValues.currency + " | " + getCurrencySymbol(editingValues.currency)
      : defaultNewExpenseCurrency +
        " | " +
        getCurrencySymbol(defaultNewExpenseCurrency);
  const countryPlaceholder =
    isEditing && editingValues ? editingValues.country : defaultNewExpenseCountry;
  const [hideAdvanced, sethideAdvanced] = useState(true);
  const [currencyPickerValue, setCurrencyPickerValue] = useState(
    defaultNewExpenseCurrency
  );
  const [countryPickerValue, setCountryPickerValue] = useState(
    () => countryLabelForPicker(defaultNewExpenseCountry)
  );
  const [loadingTravellers, setLoadingTravellers] = useState(
    !tripCtx.travellers && tripCtx.travellers?.length < 1
  );

  const [currentTravellers, setCurrentTravellers] = useState(
    tripCtx.travellers
  );
  const [whoPaid, setWhoPaid] = useState<string | null>(
    editingValues ? editingValues.whoPaid : null
  );

  const initialInputs = useMemo<ExpenseFormInputsState>(
    () => ({
      amount: {
        value:
          editingValues && editingValues.amount > 0
            ? editingValues.amount.toString()
            : "",
        isValid: true,
      },
      date: {
        value: editingValues
          ? getFormattedDate(editingValues.date)
          : getFormattedDate(DateTime.now().toJSDate()),
        isValid: true,
      },
      description: {
        value: editingValues ? editingValues.description : "",
        isValid: true,
      },
      category: {
        value: editingValues
          ? newCat
            ? pickedCat
            : editingValues.category
          : pickedCat,
        isValid: true,
      },
      country: {
        value:
          isEditing && editingValues
            ? editingValues.country
            : defaultNewExpenseCountry,
        isValid: true,
      },
      currency: {
        value:
          isEditing && editingValues
            ? editingValues.currency
            : defaultNewExpenseCurrency,
        isValid: true,
      },
      whoPaid: {
        value: editingValues ? editingValues.whoPaid : "",
        isValid: true,
      },
    }),
    [
      isEditing,
      editingValues,
      defaultNewExpenseCountry,
      defaultNewExpenseCurrency,
      newCat,
      pickedCat,
    ]
  );

  const saveDraftDataRef = useRef<(newValues?: Partial<ExpenseData>) => void>(
    () => {}
  );
  const autoExpenseLinearSplitAdjustRef = useRef(
    (_inputIdentifier: string, _enteredValue: string) => {}
  );
  const openTravellerMultiPickerRef = useRef<() => void>(() => {});

  const {
    inputs,
    setInputs,
    tempAmount,
    setTempAmount,
    amountValue,
    inputChangedHandler: baseInputChangedHandler,
    applyFieldValidity,
  } = useExpenseFormInputs({
    initialInputs,
    onInputChange: (inputIdentifier, enteredValue) => {
      autoExpenseLinearSplitAdjustRef.current(inputIdentifier, enteredValue);
    },
  });

  const [showDatePickerRange, setShowDatePickerRange] = useState(false);
  const [startDate, setStartDate] = useState(
    editingValues
      ? getFormattedDate(editingValues.startDate)
      : getFormattedDate(DateTime.now())
  );
  const [endDate, setEndDate] = useState(
    editingValues
      ? getFormattedDate(editingValues.endDate)
      : getFormattedDate(DateTime.now())
  );
  const daysBeween =
    startDate && endDate
      ? countInclusiveDaysInRange(new Date(startDate), new Date(endDate))
      : 1;

  const rangedMode = useRangedMode({
    isEditing,
    initialDuplOrSplit: editingValues
      ? Number(editingValues.duplOrSplit)
      : DuplicateOption.null,
  });

  const {
    duplOrSplit,
    alreadyDividedAmountByDays,
    shouldPromptForMode,
    onMultiDayRangeConfirmed,
    consumeModePrompt,
    confirmDuplicate,
    confirmSplit,
    clearMode,
    setModeFromDuplOrSplit,
    resolveCollapseToSingleDayAmount,
  } = rangedMode;

  const splitEditor = useSplitEditor({
    initialSplitList: resetEditOrder(editingValues?.splitList ?? []),
    initialSplitType: editingValues ? editingValues.splitType : "SELF",
    initialSplitTravellersList: editingValues?.listEQUAL?.length
      ? editingValues.listEQUAL
      : travellerUserNames(tripCtx.travellers),
    amount: +amountValue,
    whoPaid,
    tripTravellerNames: travellerUserNames(tripCtx.travellers),
    onAutosave: () => saveDraftDataRef.current(),
    duplOrSplit,
    isEditing,
    rangedDayCount: daysBeween,
    alreadyDividedAmountByDays,
  });

  const {
    splitList,
    setSplitList,
    splitType,
    splitListValid,
    setSplitListValid,
    splitTravellersList,
    setSplitTravellersList,
    inputSplitListHandler,
    removeUserFromSplit,
    splitHandler,
    setSplitType,
    autoExpenseLinearSplitAdjust,
  } = splitEditor;

  autoExpenseLinearSplitAdjustRef.current = autoExpenseLinearSplitAdjust;

  const { calcAmount, splitListCalcAmounts, hasCalcAmount } = useExpenseFx({
    tripCurrency: tripCtx.tripCurrency,
    expenseCurrency: inputs.currency.value,
    amountValue,
    splitList,
  });

  const iconString = iconName ? iconName : getCatSymbol(pickedCat);

  useEffect(() => {
    const hideAdvanceByDefault = isEditing || alwaysShowAdvancedSetting;
    sethideAdvanced(!hideAdvanceByDefault);
  }, [isEditing, alwaysShowAdvancedSetting, iconName]);

  useEffect(() => {
    if (!tripCtx.travellers || tripCtx.travellers?.length < 1)
      setLoadingTravellers(true);
    async function asyncSetTravellers() {
      await tripCtx.fetchAndSetTravellers(tripCtx.tripid);
      setLoadingTravellers(false);
    }
    asyncSetTravellers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tripCtx.travellers) {
      const userNames = travellerUserNames(tripCtx.travellers);
      setSplitTravellersList(userNames);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripCtx.travellers?.length]);

  const openDatePickerRange = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(true);
  };
  const onCancelRange = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(false);
  };

  // Calculate effective paid-back status (with timestamp override) when editing
  const effectivePaidBack = isEditing
    ? getEffectivePaidBack(editingValues, tripCtx.isPaidTimestamp)
    : isPaidString.notPaid;

  // Check if expense paidBack is overridden by timestamp
  const isOverridden =
    isEditing &&
    tripCtx.isPaidTimestamp &&
    tripCtx.isPaidTimestamp > (editingValues?.editedTimestamp || 0) &&
    effectivePaidBack === isPaidString.paid;

  const [paidBack, setPaidBack] = useState(
    isEditing ? effectivePaidBack : isPaidString.notPaid
  );
  const didUserChangePaidBackRef = useRef(false);
  const [isSpecialExpense, setIsSpecialExpense] = useState(
    editingValues?.isSpecialExpense ?? false
  );

  // Note: New expenses always default to "notPaid" - users must explicitly mark expenses as paid
  // Trip-level settlement (isPaidTimestamp) affects effective paidBack via timestamp override

  useEffect(() => {
    if (dateISO) {
      setStartDate(dateISO);
      setEndDate(dateISO);
      setInputs((curInputs) => {
        return {
          ...curInputs,
          ["date"]: { value: dateISO, isValid: true },
        };
      });
    }
  }, [dateISO]);

  // Without an amount there are no sums to name: the sentences say what the
  // answer does instead.
  const hasAmountForRange = Number(amountValue) > 0;
  const rangedPromptLabels = useMemo(
    () => ({
      duplicate: (values: RangedPromptValues) =>
        i18n.t(
          hasAmountForRange ? "rangedPerDayText" : "rangedPerDayPlain",
          values
        ),
      split: (values: RangedPromptValues) =>
        i18n.t(
          hasAmountForRange ? "rangedInTotalText" : "rangedInTotalPlain",
          values
        ),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [i18n.locale, hasAmountForRange]
  );

  const rangedPromptInput = useMemo(
    () => ({
      amount: Number(amountValue),
      inclusiveDayCount: daysBeween,
      alreadyDividedAmountByDays,
      formatAmount: (amount: number) =>
        formatExpenseWithCurrency(amount, inputs.currency.value),
      labels: rangedPromptLabels,
    }),
    [
      amountValue,
      inputs.currency.value,
      daysBeween,
      alreadyDividedAmountByDays,
      rangedPromptLabels,
    ]
  );

  const duplOrSplitString = useCallback(
    (duplOrSplitNum: number) =>
      buildRangedDuplOrSplitPromptString(duplOrSplitNum, rangedPromptInput),
    [rangedPromptInput]
  );

  // The days the Expense had before the calendar gave it a span: where
  // Cancel in the question about that span goes back to.
  const datesBeforeRangeRef = useRef<{
    startDate: typeof startDate;
    endDate: typeof endDate;
  } | null>(null);

  const onConfirmRange = (expenseOut) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(false);
    datesBeforeRangeRef.current = { startDate, endDate };
    // hotfixing datebug for asian countries
    const pickedStartDate = DateTime.fromJSDate(expenseOut.startDate).toJSDate();
    const pickedEndDate = DateTime.fromJSDate(expenseOut.endDate).toJSDate();
    const startDateFormat = getFormattedDate(pickedStartDate);
    const endDateFormat = getFormattedDate(pickedEndDate);
    setStartDate(startDateFormat);
    setEndDate(endDateFormat);

    const isRange = startDateFormat !== endDateFormat;
    trackEvent(
      isRange ? VexoEvents.DATE_RANGE_PICKED : VexoEvents.DATE_PICKED,
      {
        startDate: startDateFormat,
        endDate: endDateFormat,
        isRange: isRange,
      }
    );
    // no range
    if (startDateFormat === endDateFormat) {
      inputChangedHandler("date", startDateFormat);
      const adjustedAmount = resolveCollapseToSingleDayAmount({
        amount: Number(amountValue),
        inclusiveDayCount: daysBeween,
      });
      if (adjustedAmount !== null) {
        inputChangedHandler("amount", adjustedAmount);
      }
      clearMode();
      return;
    }
    onMultiDayRangeConfirmed();

    // TODO: make this structured
  };
  useLayoutEffect(() => {
    if (!shouldPromptForMode) return;
    consumeModePrompt();
    // Is the amount one day's (Ranged duplicate) or what all the days cost
    // (Ranged split)? Both answers say what they come to.
    Alert.alert(
      hasAmountForRange
        ? i18n.t("rangedAskTitle", {
            amount: formatExpenseWithCurrency(
              Number(amountValue),
              inputs.currency.value
            ),
          })
        : i18n.t("rangedAskTitlePlain"),
      hasAmountForRange
        ? i18n.t("rangedAskText", {
            duplicate: duplOrSplitString(DuplicateOption.duplicate),
            split: duplOrSplitString(DuplicateOption.split),
          })
        : i18n.t("rangedAskTextPlain", { days: daysBeween }),
      [
        {
          text: i18n.t("rangedPerDay"),
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            confirmDuplicate();
          },
        },
        {
          text: i18n.t("rangedInTotal"),
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            confirmSplit();
          },
        },
        {
          // No span after all: back to the days the Expense had before.
          text: i18n.t("cancel"),
          style: "cancel",
          onPress: () => {
            const before = datesBeforeRangeRef.current;
            if (before) {
              setStartDate(before.startDate);
              setEndDate(before.endDate);
            }
            clearMode();
          },
        },
      ],
      { cancelable: false }
    );
  }, [
    startDate,
    endDate,
    amountValue,
    inputs.currency.value,
    daysBeween,
    shouldPromptForMode,
    duplOrSplitString,
    consumeModePrompt,
    confirmDuplicate,
    confirmSplit,
    clearMode,
    hasAmountForRange,
  ]);

  useEffect(() => {
    if (netCtx.strongConnection) {
      setCurrentTravellers(tripCtx.travellers);
    }
  }, [tripCtx.travellers, netCtx.strongConnection]);

  const IsSoloTraveller = currentTravellers?.length === 1;
  const currentTravellersAsItems = useCallback(
    () => travellerToDropdown(currentTravellers, true),
    [currentTravellers]
  );

  const [modalFlow, setModalFlow] = useState<ModalFlowState>(
    MODAL_FLOW_STATE.CLOSED
  );

  const runModalFlowEffects = useCallback(
    (effects: Parameters<typeof applyModalFlowEffects>[0]) => {
      applyModalFlowEffects(effects, {
        setSplitType,
        runSplitHandler: splitHandler,
        openTravellerMultiPicker: () => openTravellerMultiPickerRef.current(),
        navigateShare: () =>
          navigation.navigate("Share", { tripId: tripCtx.tripid }),
      });
    },
    [navigation, setSplitType, splitHandler, tripCtx.tripid]
  );

  const nextModal = useCallback(
    (selectedValue: string) => {
      const result = modalFlowReducer(modalFlow, selectedValue);
      setModalFlow(result.next);
      runModalFlowEffects(result.effects);

      if (result.deferred?.reopen) {
        setTimeout(() => {
          setModalFlow(result.deferred!.reopen!);
        }, MODAL_FLOW_DEFER_MS);
      } else if (result.deferred?.effects) {
        setTimeout(() => {
          runModalFlowEffects(result.deferred!.effects!);
        }, MODAL_FLOW_DEFER_MS);
      }
    },
    [runModalFlowEffects, modalFlow]
  );

  const [items, setItems] = useState(currentTravellersAsItems);

  // Wrap setWhoPaid with logging
  const setWhoPaidWithLogging = (value) => {
    setWhoPaidWithAutoSave(value);
  };

  // Custom setValue handler to handle both normal selections and special __ADD_TRAVELLER__ case
  const handleWhoPaidChange = (value) => {
    // Ignore function objects (weird DropDownPicker behavior for special case)
    if (typeof value === "function") {
      return;
    }

    // Handle normal string values
    if (value === "__ADD_TRAVELLER__") {
      setWhoPaidWithLogging(userCtx.userName);
      trackEvent(VexoEvents.WHO_PAID_SELECTED, {
        whoPaid: userCtx.userName,
        isNewTraveller: true,
      });
    } else {
      setWhoPaidWithLogging(value);
      trackEvent(VexoEvents.WHO_PAID_SELECTED, {
        whoPaid: value,
        isNewTraveller: false,
      });
    }
  };
  const isAndroid = Platform.OS == "android";

  const splitTypesItems = splitTypesDropdown();
  const [splitItems, setSplitTypeItems] = useState(splitTypesItems);

  const currentTravellersForEqualSplit = useCallback(
    () => travellerToDropdown(currentTravellers, false),
    [currentTravellers]
  );
  const [splitItemsEQUAL, setSplitItemsEQUAL] = useState(
    currentTravellersForEqualSplit
  );
  useEffect(() => {
    setSplitItemsEQUAL(currentTravellersForEqualSplit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTravellers?.length]);
  const [openEQUAL, setOpenEQUAL] = useState(false);

  const last500Daysexpenses = useMemo(
    () =>
      expCtx.expenses.filter(
        (expense) =>
          expense.date > DateTime.now().minus({ days: 500 }).toJSDate()
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expCtx.expenses?.length]
  );
  // Extract unique suggestions once to avoid per-keystroke work
  const suggestionData = useMemo(() => {
    if (!last500Daysexpenses?.length) return [];
    const uniqueDescriptions = new Set<string>();
    for (const expense of last500Daysexpenses) {
      const description = expense.description?.trim();
      if (!description) continue;
      uniqueDescriptions.add(description);
      if (uniqueDescriptions.size >= 200) break;
    }
    return Array.from(uniqueDescriptions);
  }, [last500Daysexpenses]);

  const scheduleDraftSaveRef = useRef<(newValues?: Partial<ExpenseData>) => void>(
    () => {}
  );

  const categoryAutomap = useCategoryAutomap({
    pickedCat,
    categories: getMMKVObject(MMKV_KEYS.CATEGORY_LIST) ?? DEFAULTCATEGORIES,
    recentExpenses: last500Daysexpenses,
    initialIcon: iconString,
    onApplyCategory: ({ category, description }) => {
      setInputs((prevInputs) => ({
        ...prevInputs,
        category: { value: category, isValid: true },
        description: { value: description, isValid: true },
      }));
      scheduleDraftSaveRef.current();
    },
  });
  const {
    icon,
    setIcon,
    debouncedAutoCategory,
    updateCategoryAndIcon,
    syncIconForCategory,
  } = categoryAutomap;

  useEffect(() => {
    if (pickedCat) {
      syncIconForCategory(pickedCat);
    } else if (editingValues?.category) {
      syncIconForCategory(editingValues.category);
    } else if (editingValues?.iconName) {
      setIcon(editingValues.iconName);
    }
  }, [
    pickedCat,
    editingValues?.category,
    editingValues?.iconName,
    syncIconForCategory,
    setIcon,
  ]);

  useEffect(() => {
    syncIconForCategory(inputs.category.value);
  }, [inputs.category.value, syncIconForCategory]);

  const makeFormSnapshot = useCallback(
    (overrides: Partial<ExpenseFormSnapshot> = {}): ExpenseFormSnapshot => ({
      uid: authCtx.uid,
      amountInput: inputs.amount.value,
      amountValue,
      dateIso: inputs.date.value,
      startDateIso: startDate,
      endDateIso: endDate,
      description: inputs.description.value,
      categoryInput: inputs.category.value,
      country: inputs.country.value,
      currency: inputs.currency.value,
      whoPaid,
      splitType,
      splitList,
      listEQUAL: splitTravellersList,
      paidBack,
      isSpecialExpense,
      duplOrSplit,
      iconName,
      alreadyDividedAmountByDays,
      newCat,
      pickedCat,
      isSoloTraveller: IsSoloTraveller,
      userName: userCtx.userName,
      lastCountry: userCtx.lastCountry,
      ...overrides,
    }),
    [
      authCtx.uid,
      inputs.amount.value,
      inputs.category.value,
      inputs.country.value,
      inputs.currency.value,
      inputs.date.value,
      inputs.description.value,
      amountValue,
      startDate,
      endDate,
      whoPaid,
      splitType,
      splitList,
      splitTravellersList,
      paidBack,
      isSpecialExpense,
      duplOrSplit,
      iconName,
      alreadyDividedAmountByDays,
      newCat,
      pickedCat,
      IsSoloTraveller,
      userCtx.lastCountry,
      userCtx.userName,
    ]
  );

  const saveDraftData = useCallback(
    (newValues: Partial<ExpenseData> = {}) => {
      setExpenseDraft(
        editedExpenseId,
        toExpenseDraft(makeFormSnapshot(), newValues)
      );
    },
    [editedExpenseId, makeFormSnapshot]
  );
  useEffect(() => {
    saveDraftDataRef.current = saveDraftData;
  }, [saveDraftData]);
  const scheduleDraftSave = useMemo(
    () =>
      callDebounced((newValues?: Partial<ExpenseData>) => {
        if (!editedExpenseId) return;
        saveDraftDataRef.current(newValues);
      }, 300),
    [editedExpenseId]
  );
  useEffect(() => {
    scheduleDraftSaveRef.current = scheduleDraftSave;
  }, [scheduleDraftSave]);

  // Load new category when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      const tempCat = getExpenseCat(editedExpenseId);

      if (tempCat?.category) {
        updateCategoryAndIcon(tempCat.category, {
          description: inputs.description.value,
          category: inputs.category.value,
        });
        saveDraftData({ category: tempCat.category });
        clearExpenseCat(editedExpenseId);
      }
    }, [editedExpenseId, updateCategoryAndIcon, saveDraftData])
  );

  // Check for draft data on mount and show restore prompt for both new and existing expenses
  useEffect(() => {
    const draftData: ExpenseData = getExpenseDraft(editedExpenseId);
    if (draftData) {
      const changedItems = summarizeDraftChanges(draftData, {
        lastCountry: userCtx.lastCountry,
        lastCurrency: userCtx.lastCurrency,
      });

      const changedItemsText =
        changedItems.length > 0
          ? `\n\n${i18n.t("unsavedItems")}:\n${changedItems.join("\n")}`
          : "";

      Alert.alert(
        i18n.t("unsavedChanges"),
        `${i18n.t("unsavedChangesMessage")}${changedItemsText}`,
        [
          {
            text: i18n.t("discard"),
            style: "destructive",
            onPress: () => {
              clearExpenseDraft(editedExpenseId);
            },
          },
          {
            text: i18n.t("restore"),
            onPress: () => {
              const restored = applyDraftToForm(draftData);
              if (restored.inputs) {
                setInputs(restored.inputs);
              }
              if (restored.splitType) {
                setSplitType(restored.splitType);
              }
              if (restored.listEQUAL) {
                setSplitTravellersList(restored.listEQUAL);
              }
              if (restored.splitList) {
                setSplitList(restored.splitList);
              }
              if (restored.duplOrSplit !== undefined) {
                setModeFromDuplOrSplit(restored.duplOrSplit);
              }
              if (restored.paidBack) {
                setPaidBack(restored.paidBack);
              }
              if (restored.isSpecialExpense !== undefined) {
                setIsSpecialExpense(restored.isSpecialExpense);
              }
              if (restored.startDate) {
                setStartDate(restored.startDate);
              }
              if (restored.endDate) {
                setEndDate(restored.endDate);
              }
            },
          },
        ]
      );
    }
  }, [
    editedExpenseId,
    userCtx.lastCountry,
    userCtx.lastCurrency,
  ]);

  // Wrapper functions that include auto-save
  const setWhoPaidWithAutoSave = useCallback(
    (value) => {
      setWhoPaid(value);
      scheduleDraftSave();
    },
    [scheduleDraftSave]
  );

  const setPaidBackWithAutoSave = useCallback(
    (value) => {
      didUserChangePaidBackRef.current = true;
      setPaidBack(value);
      trackEvent(VexoEvents.EXPENSE_PAID_TOGGLE_CHANGED, {
        paidBack: value === isPaidString.paid,
      });
      scheduleDraftSave();
    },
    [scheduleDraftSave]
  );

  // If the edited expense changes (or effectivePaidBack changes due to settlement timestamp),
  // only sync local UI state if the user hasn't manually changed it in this session.
  useEffect(() => {
    if (!isEditing) return;
    if (didUserChangePaidBackRef.current) return;
    setPaidBack(effectivePaidBack);
  }, [effectivePaidBack, isEditing, editingValues?.id]);

  const setIsSpecialExpenseWithAutoSave = useCallback(
    (value) => {
      setIsSpecialExpense(value);
      trackEvent(VexoEvents.EXPENSE_SPECIAL_TOGGLE_CHANGED, {
        isSpecial: value,
      });
      scheduleDraftSave();
    },
    [scheduleDraftSave]
  );

  const inputChangedHandler = useCallback(
    (inputIdentifier: string, enteredValue: string) => {
      baseInputChangedHandler(inputIdentifier, enteredValue);
      scheduleDraftSave();
      debouncedAutoCategory(inputIdentifier, enteredValue);
    },
    [baseInputChangedHandler, debouncedAutoCategory, scheduleDraftSave]
  );

  const currencyChosenByUserRef = useRef(false);
  const countryChosenByUserRef = useRef(false);

  useEffect(() => {
    if (currencyChosenByUserRef.current) {
      return;
    }
    const preferred = resolveLoadedLastCurrencyIfStale({
      isEditing,
      lastCurrency: userCtx.lastCurrency,
      currentCurrency: inputs.currency.value,
      tripCurrency: tripCtx.tripCurrency,
      mostRecentExpenseCurrency: mostRecentExpense?.currency,
    });
    if (preferred) {
      inputChangedHandler("currency", preferred);
      setCurrencyPickerValue(preferred);
    }
  }, [
    isEditing,
    inputChangedHandler,
    inputs.currency.value,
    mostRecentExpense?.currency,
    tripCtx.tripCurrency,
    userCtx.lastCurrency,
  ]);

  useEffect(() => {
    if (countryChosenByUserRef.current) {
      return;
    }
    const preferred = resolveLoadedLastCountryIfStale({
      isEditing,
      lastCountry: userCtx.lastCountry,
      currentCountry: inputs.country.value,
      mostRecentExpenseCountry: mostRecentExpense?.country,
    });
    if (preferred) {
      inputChangedHandler("country", preferred);
      setCountryPickerValue(countryLabelForPicker(preferred));
    }
  }, [
    isEditing,
    inputChangedHandler,
    inputs.country.value,
    mostRecentExpense?.country,
    userCtx.lastCountry,
  ]);

  const openTravellerMultiPicker = useCallback(() => {
    if (!editingValues) {
      const userNames = travellerUserNames(currentTravellers);
      setSplitTravellersList(userNames);
    }
    setModalFlow(MODAL_FLOW_STATE.EXACT_SHARING);
  }, [currentTravellers, editingValues, setSplitTravellersList]);
  openTravellerMultiPickerRef.current = openTravellerMultiPicker;

  // Never call setState during render: move these guards into effects.
  useEffect(() => {
    if ((splitType === splitTypes.SELF || IsSoloTraveller) && openEQUAL) {
      setOpenEQUAL(false);
    }
  }, [IsSoloTraveller, openEQUAL, splitType]);

  useEffect(() => {
    if (splitType === splitTypes.EQUAL && openEQUAL) {
      splitHandler(splitTypes.EQUAL);
      setOpenEQUAL(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openEQUAL, splitType]);

  async function submitHandler() {
    const expenseData = buildExpenseData(makeFormSnapshot());

    if (!splitListValid && splitType !== splitTypes.SELF) {
      Alert.alert(i18n.t("sorry"), i18n.t("sorrySplitList"));
      return;
    }

    const { valid, fieldValidity } = validateExpenseData(expenseData);
    if (!valid || !splitListValid) {
      applyFieldValidity(fieldValidity);
      addDefaultValues(pickedCat);
      return;
    }

    if (inputs.country.value && inputs.country.value !== "") {
      userCtx.setLastCountry(inputs.country.value);
      await secureStoreSetItem("lastCountry", inputs.country.value);
    }
    if (inputs.currency.value && inputs.currency.value !== "") {
      userCtx.setLastCurrency(inputs.currency.value);
      await secureStoreSetItem("lastCurrency", inputs.currency.value);
    }
    await onSubmit(expenseData);
  }

  async function fastSubmit() {
    if (!splitListValid && splitType !== splitTypes.SELF) {
      Alert.alert(i18n.t("sorry"), i18n.t("sorrySplitList"));
      return;
    }

    const expenseData = buildFastExpenseData(
      makeFormSnapshot({
        listEQUAL: travellerUserNames(currentTravellers),
      })
    );
    await onSubmit(expenseData);
  }

  function addDefaultValues(arg) {
    if (!inputs.description.isValid) {
      inputChangedHandler("description", arg);
    }
    if (!inputs.category.isValid) {
      inputChangedHandler("category", arg);
    }
    if (!inputs.country.isValid) {
      inputChangedHandler(
        "country",
        resolveDefaultNewExpenseCountry({
          lastCountry: userCtx.lastCountry,
          mostRecentExpenseCountry: mostRecentExpense?.country,
        })
      );
    }
    if (!inputs.currency.isValid) {
      inputChangedHandler(
        "currency",
        resolveDefaultNewExpenseCurrency({
          lastCurrency: userCtx.lastCurrency,
          tripCurrency: tripCtx.tripCurrency,
          mostRecentExpenseCurrency: mostRecentExpense?.currency,
        })
      );
    }
    if (!inputs.whoPaid.isValid) {
      setWhoPaidWithLogging(userCtx.userName);
    }
  }

  function toggleAdvancedHandler() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newState = !hideAdvanced;
    sethideAdvanced(newState);
    trackEvent(VexoEvents.ADVANCED_OPTIONS_TOGGLED, {
      showAdvanced: newState,
    });
  }

  const isLimitedByPremium = async () => {
    const isPremium = await isPremiumMember();
    if (isPremium) return false;
    const expenses = expCtx.expenses;
    const expensesLength = expenses.length || 0;
    const newExpenseDateRange = daysBeween || 1;
    const tooManyExpenses =
      expensesLength + newExpenseDateRange > MAX_EXPENSES_PERTRIP_NONPREMIUM;
    return tooManyExpenses;
  };

  const freeExpensesLeft =
    isEditing || userCtx.isPremium
      ? null
      : freeExpensesToWarnAbout(expCtx.expenses?.length ?? 0);

  const advancedSubmitHandler = async () => {
    // setIsSubmitting(true);
    if (!isEditing) {
      if (await isLimitedByPremium()) {
        openPaywall(navigation, "expense_limit");
        return;
      }
    }

    // Check split list validity BEFORE closing modal/navigating
    if (!splitListValid && splitType !== splitTypes.SELF) {
      Alert.alert(i18n.t("sorry"), i18n.t("sorrySplitList"));
      return;
    }

    Toast.show({
      type: "loading",
      text1: i18n.t("toastSaving1"),
      text2: i18n.t("toastSaving2"),
      autoHide: false,
    });
    navigation.popToTop();
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    hideAdvanced ? await fastSubmit() : await submitHandler();
    Toast.hide();
  };

  const debouncedSubmit = callDebounced(advancedSubmitHandler, 500);

  const askChatGPTHandler = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    trackEvent(VexoEvents.GET_LOCAL_PRICE_PRESSED, {
      price: amountValue,
      currency: inputs.currency.value,
      country: inputs.country.value,
      product: inputs.description.value,
    });
    navigation.navigate("GPTDeal", {
      price: amountValue,
      currency: inputs.currency.value,
      country: inputs.country.value,
      product: inputs.description.value,
      inclusiveDayCount: daysBeween || 1,
      duplOrSplit,
      alreadyDividedAmountByDays,
    });
  };

  const getLocalPriceRowHint = useMemo(
    () =>
      expenseFormLocalPriceHint({
        product: inputs.description.value,
        country: inputs.country.value,
        price: amountValue,
        currency: inputs.currency.value,
        inclusiveDayCount: daysBeween || 1,
        duplOrSplit,
        alreadyDividedAmountByDays,
      }),
    [
      inputs.description.value,
      inputs.country.value,
      inputs.currency.value,
      amountValue,
      daysBeween,
      duplOrSplit,
      alreadyDividedAmountByDays,
    ]
  );

  const hideSpecialTooltip = hideSpecial
    ? i18n.t("specString1")
    : "\n" + i18n.t("specString2");

  function updateCurrency() {
    // split the countryValue into country and currency
    const currency = currencyPickerValue?.split("- ")[0]?.split(" ")[0]?.trim();
    // const country = currencyPickerValue?.split("- ")[1].trim();
    currencyChosenByUserRef.current = true;
    inputChangedHandler("currency", currency);
  }

  function updateCountry() {
    const country_EN = countryPickerValue?.split("- ")[0].trim();
    countryChosenByUserRef.current = true;
    inputChangedHandler("country", country_EN);
  }

  const formIsInvalid =
    !inputs.amount.isValid ||
    !inputs.description.isValid ||
    !inputs.currency.isValid;
  const showWhoPaid = amountValue !== "";
  const whoPaidValid = whoPaid !== null;
  const splitTypeSelf = splitType === splitTypes.SELF;
  const splitListHasNonZeroEntries = splitList?.some(
    (item) => item.amount !== 0
  );
  let dateIsRanged =
    startDate?.toString().slice(0, 10) !== endDate?.toString().slice(0, 10);
  // if no startDate or no endDate, then date is not ranged
  if (!startDate || !endDate) {
    dateIsRanged = false;
  }

  const currencySymbol = getCurrencySymbol(inputs.currency.value);
  const amountLabel = i18n.t("priceIn") + currencySymbol;
  // Amounts in rupiah or dong run to eight digits and still have to fit.
  const amountLength = inputs.amount.value?.length ?? 0;
  const amountFontSize = scaled(
    amountLength > 11 ? 26 : amountLength > 8 ? 32 : 40
  );
  const blockGap = layout.space(3);

  const openCategoryPicker = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const idCatData: IDCat = {
      expenseId: editedExpenseId,
      category: inputs.category.value,
    };
    setExpenseCat(editedExpenseId, idCatData);
    saveDraftData();
    navigation.navigate("CategoryPick", {
      expenseId: editedExpenseId,
      isUpdating: isEditing,
    });
  };

  /** Back to even shares for every Traveller of the Trip, still editable. */
  const splitBetweenAllHandler = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const tempSplitType: splitType = splitTypes.EXACT;
    const userNames = travellerUserNames(currentTravellers);
    const listSplits = calcSplitList(
      tempSplitType,
      +amountValue,
      userCtx.userName,
      userNames
    );
    if (listSplits) {
      // Nobody picked yet means the signed-in Traveller paid. Say so now, so
      // that the shares show who paid and the kind of Split above them, as
      // they do for a saved Expense.
      if (whoPaid === null) setWhoPaidWithLogging(userCtx.userName);
      setSplitType(tempSplitType);
      const splitsWithoutOrder = resetEditOrder(listSplits);
      setSplitList(splitsWithoutOrder);
      setSplitListValid(
        validateSplitList(splitsWithoutOrder, tempSplitType, +amountValue)
      );
    }
  };

  // What every Expense needs: how much, for what, and its category.
  const essentialsCard = (
    <View style={styles.card}>
      <View testID="expense-form-field-amount" style={styles.amountBlock}>
        <Text
          style={[
            styles.amountLabel,
            !inputs.amount.isValid && styles.invalidText,
          ]}
        >
          {amountLabel}
        </Text>
        <View style={styles.amountRow}>
          <Input
            style={styles.amountField}
            inputStyle={[
              styles.amountInput,
              { fontSize: amountFontSize },
              !inputs.amount.isValid && styles.invalidText,
            ]}
            placeholder="0"
            textInputConfig={{
              keyboardType: "decimal-pad",
              onChangeText: (value: string) =>
                inputChangedHandler("amount", value),
              value: inputs.amount.value,
              accessibilityLabel: amountLabel,
              // Return saves on a Mac; on a touch keyboard it only closes it
              ...(isRunningOnMac && { onSubmitEditing: debouncedSubmit }),
            }}
            autoFocus={!isEditing}
          />
          {!!inputs.amount.value && isAndroid && (
            <RoundIconButton
              icon="add"
              variant="plain"
              accessibilityLabel="+"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const _tempAmount = +tempAmount;
                const newAmount = _tempAmount + Number(inputs.amount.value);
                setTempAmount(newAmount.toFixed(2));
                inputChangedHandler("amount", "");
              }}
            />
          )}
          {!inputs.amount.value && !!tempAmount && (
            <RoundIconButton
              icon="return-down-back"
              variant="plain"
              accessibilityLabel="="
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const _tempAmount = +tempAmount;
                inputChangedHandler("amount", _tempAmount.toFixed(2));
                setTempAmount("");
              }}
            />
          )}
        </View>
        {(!!tempAmount || hasCalcAmount) && (
          <View style={styles.amountNotes}>
            {tempAmount ? (
              <Text style={styles.amountNote}>
                {"+ "}
                {formatExpenseWithCurrency(tempAmount, inputs.currency.value)}
              </Text>
            ) : null}
            {hasCalcAmount ? (
              <Text style={styles.amountNote}>
                {"= "}
                {formatExpenseWithCurrency(calcAmount, tripCtx.tripCurrency)}
              </Text>
            ) : null}
          </View>
        )}
      </View>
      <View style={styles.hairline} />
      <View style={styles.descriptionRow}>
        <Pressable
          testID="expense-form-category"
          accessibilityRole="button"
          accessibilityLabel={`${i18n.t("category")}: ${getCatLocalized(
            inputs.category.value
          )}`}
          hitSlop={4}
          onPress={openCategoryPicker}
          style={({ pressed }) => [
            styles.categoryButton,
            pressed && Pressed.dim,
          ]}
        >
          <IconChip
            icon={icon}
            color={categoryColor(inputs.category.value)}
            size={40}
          />
          <View style={styles.categoryBadge}>
            <Ionicons
              name="chevron-down"
              size={scaled(10)}
              color={Colors.ink2}
            />
          </View>
        </Pressable>
        <Autocomplete
          variant="row"
          value={inputs.description.value}
          containerStyle={styles.descriptionField}
          onChange={(value: string) =>
            inputChangedHandler("description", value)
          }
          label={i18n.t("descriptionLabel")}
          data={suggestionData}
          showOnEmpty={false}
          placeholder=""
        />
      </View>
    </View>
  );

  const advancedToggle = !alwaysShowAdvancedSetting ? (
    <MoreOptionsToggle
      testID="expense-form-toggle-advanced"
      expanded={!hideAdvanced}
      onPress={toggleAdvancedHandler}
    />
  ) : null;

  // Where and when: these start from the last Expense and are rarely changed.
  const detailsCard = (
    <FormCard>
      <FormRow
        label={i18n.t("currencyLabel")}
        invalid={!inputs.currency.isValid}
      >
        <CurrencyPicker
          variant="row"
          valid={inputs.currency.isValid}
          countryValue={currencyPickerValue}
          setCountryValue={setCurrencyPickerValue}
          onChangeValue={updateCurrency}
          placeholder={currencyPlaceholder}
          inputCurrencyCode={inputs.currency.value}
        />
      </FormRow>
      <View testID="expense-form-field-date">
        <FormRow label={i18n.t("dateLabel")}>
          <DatePickerContainer
            variant="row"
            openDatePickerRange={openDatePickerRange}
            startDate={startDate}
            endDate={endDate}
            dateIsRanged={dateIsRanged}
          />
        </FormRow>
        {duplOrSplit !== 0 && (
          <Text style={styles.rangeNote}>{duplOrSplitString(duplOrSplit)}</Text>
        )}
      </View>
      <FormRow
        testID="expense-form-field-country"
        label={i18n.t("countryLabel")}
        accessory={
          <ExpenseCountryFlag
            countryName={inputs.country.value?.split("- ")[0].trim()}
            size={14}
            style={styles.countryFlag}
            containerStyle={styles.countryFlagFrame}
          ></ExpenseCountryFlag>
        }
      >
        <CountryPicker
          variant="row"
          countryValue={countryPickerValue}
          setCountryValue={setCountryPickerValue}
          onChangeValue={updateCountry}
          placeholder={countryPlaceholder}
        ></CountryPicker>
      </FormRow>
      {hideSpecial && (
        <SettingsSwitch
          toggleState={() => {
            setIsSpecialExpenseWithAutoSave(!isSpecialExpense);
          }}
          label={
            isSpecialExpense
              ? i18n.t("specString3") + hideSpecialTooltip
              : i18n.t("specString4")
          }
          state={isSpecialExpense}
          style={styles.switchRow}
        />
      )}
    </FormCard>
  );

  const whoPaidFieldProps = pickerFieldProps({
    valid: inputs.whoPaid.isValid,
    variant: "row",
  });
  const whoPaidRow = showWhoPaid ? (
    <FormRow
      key="who-paid"
      testID="expense-form-field-who-paid"
      label={i18n.t("whoPaid")}
      invalid={!inputs.whoPaid.isValid}
    >
      {loadingTravellers ? (
        <ActivityIndicator
          size="small"
          color={Colors.brand2}
          style={styles.rowSpinner}
        />
      ) : (
        <DropDownPicker
          open={modalFlow === MODAL_FLOW_STATE.WHO_PAID}
          value={whoPaid}
          items={items}
          setOpen={(open) => {
            setModalFlow(
              open ? MODAL_FLOW_STATE.WHO_PAID : MODAL_FLOW_STATE.CLOSED
            );
          }}
          setValue={handleWhoPaidChange}
          setItems={setItems}
          onClose={() => {
            if (modalFlow === MODAL_FLOW_STATE.WHO_PAID) {
              setModalFlow(MODAL_FLOW_STATE.CLOSED);
            }
          }}
          onOpen={() => {
            setModalFlow(MODAL_FLOW_STATE.WHO_PAID);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
          onSelectItem={(item) => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

            if (item.value === MODAL_FLOW_ADD_TRAVELLER) {
              setWhoPaidWithLogging(userCtx.userName);
              setSplitType(splitTypes.SELF);
            } else {
              setWhoPaidWithLogging(item.value);
            }

            nextModal(item.value);
          }}
          listMode="MODAL"
          {...pickerModalProps({ title: i18n.t("whoPaid") })}
          placeholder={userCtx.userName}
          {...whoPaidFieldProps}
          // Nobody picked yet means the signed-in Traveller paid, so their
          // name is the value, not a hint.
          placeholderStyle={[
            whoPaidFieldProps.placeholderStyle,
            styles.placeholderAsValue,
          ]}
        />
      )}
    </FormRow>
  ) : null;

  const splitTypeRow =
    showWhoPaid && whoPaidValid && !IsSoloTraveller ? (
      <FormRow
        key="split-type"
        testID="expense-form-field-split"
        label={i18n.t("splitLabel")}
      >
        <DropDownPicker
          open={modalFlow === MODAL_FLOW_STATE.HOW_SHARED}
          value={splitType}
          items={splitItems}
          setOpen={(open) => {
            setModalFlow(
              open ? MODAL_FLOW_STATE.HOW_SHARED : MODAL_FLOW_STATE.CLOSED
            );
          }}
          setValue={setSplitType}
          setItems={setSplitTypeItems}
          onSelectItem={(item) => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (item.value === splitTypes.EXACT) {
              setSplitType(item.value);
            }
            nextModal(item.value);
          }}
          onClose={() => {
            if (modalFlow === MODAL_FLOW_STATE.HOW_SHARED) {
              setModalFlow(MODAL_FLOW_STATE.CLOSED);
            }
          }}
          onOpen={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
          listMode="MODAL"
          {...pickerModalProps({ title: i18n.t("howShared") })}
          placeholder={i18n.t("placeholderSharedExpense")}
          {...pickerFieldProps({ variant: "row" })}
        />
      </FormRow>
    ) : null;

  const splitRows =
    !splitTypeSelf && splitList?.length > 0 ? (
      <View key="split-rows" style={styles.splitRows}>
        {splitList.map((item, index) => {
          const calcShare = splitListCalcAmounts[index];
          return (
            <View key={item.userName} style={styles.splitRow}>
              <Avatar
                name={item.userName}
                size={32}
                filled={item.userName === whoPaid}
              />
              <View style={styles.splitWho}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.splitName,
                    !splitListValid && styles.invalidText,
                  ]}
                >
                  {item.userName}
                </Text>
                {calcShare ? (
                  <Text numberOfLines={1} style={styles.splitCalcAmount}>
                    {"= "}
                    {formatExpenseWithCurrency(calcShare, tripCtx.tripCurrency)}
                  </Text>
                ) : null}
              </View>
              <Input
                style={styles.splitField}
                inputStyle={styles.splitInput}
                invalid={!splitListValid}
                textInputConfig={{
                  onFocus: () => {
                    if (splitType === splitTypes.EQUAL) {
                      setSplitType(splitTypes.EXACT);
                    }
                  },
                  keyboardType: "decimal-pad",
                  onChangeText: (value: string) =>
                    inputSplitListHandler(index, item, value),
                  value: splitAmountDisplayValue(item),
                  accessibilityLabel: `${item.userName}, ${currencySymbol}`,
                }}
              />
              <Text numberOfLines={1} style={styles.splitSymbol}>
                {currencySymbol}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={i18n.t("removeFromSplit", {
                  name: item.userName,
                })}
                hitSlop={11}
                onPress={() => {
                  removeUserFromSplit(item.userName);
                }}
                style={({ pressed }) => pressed && Pressed.dim}
              >
                <Ionicons
                  name="close-circle"
                  size={scaled(22)}
                  color={Colors.ink4}
                />
              </Pressable>
            </View>
          );
        })}
        {!splitListValid && (
          <Text accessibilityRole="alert" style={styles.splitError}>
            {i18n.t("splitSumMismatch")}
          </Text>
        )}
      </View>
    ) : null;

  const splitBetweenAllRow =
    showWhoPaid && !loadingTravellers && !IsSoloTraveller ? (
      <Pressable
        key="split-all"
        testID="expense-form-split-all"
        accessibilityRole="button"
        onPress={splitBetweenAllHandler}
        style={({ pressed }) => [styles.cardAction, pressed && Pressed.dim]}
      >
        <Ionicons
          name="people-outline"
          size={scaled(20)}
          color={Colors.brand2}
        />
        <Text style={styles.cardActionText}>{i18n.t("splitBetweenAll")}</Text>
      </Pressable>
    ) : null;

  const paidBackRow =
    !splitTypeSelf && splitListHasNonZeroEntries ? (
      <View key="paid-back" style={styles.paidBack}>
        {isOverridden ? (
          <View style={styles.settledNote}>
            <Ionicons
              name="information-circle-outline"
              size={scaled(18)}
              color={Colors.ink3}
            />
            <Text style={styles.settledNoteText}>
              {i18n.t("expenseMarkedPaidDueToSettlement")}
            </Text>
          </View>
        ) : (
          <SegmentedControl
            variant="plain"
            value={paidBack}
            onChange={(value) => setPaidBackWithAutoSave(value)}
            options={[
              { value: isPaidString.notPaid, label: i18n.t("notPaidLabel") },
              { value: isPaidString.paid, label: i18n.t("paidLabel") },
            ]}
          />
        )}
      </View>
    ) : null;

  const hasSplitCard = !!(
    whoPaidRow ||
    splitTypeRow ||
    splitRows ||
    splitBetweenAllRow ||
    paidBackRow
  );

  // Opened by the steps after "who paid", never by a tap of its own, so it
  // takes no room in the form.
  const sharedBetweenPicker =
    !loadingTravellers && !splitTypeSelf && !IsSoloTraveller ? (
      <DropDownPicker
        open={modalFlow === MODAL_FLOW_STATE.EXACT_SHARING || openEQUAL}
        value={splitTravellersList}
        items={splitItemsEQUAL}
        setOpen={(open) => {
          if (open) {
            setModalFlow(MODAL_FLOW_STATE.EXACT_SHARING);
          } else {
            setModalFlow(MODAL_FLOW_STATE.CLOSED);
            setOpenEQUAL(false);
          }
        }}
        onOpen={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        onSelectItem={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        setValue={setSplitTravellersList}
        setItems={setSplitItemsEQUAL}
        onClose={() => {
          setModalFlow(MODAL_FLOW_STATE.CLOSED);
          splitHandler(splitType);
        }}
        listMode="MODAL"
        multiple={true}
        min={1}
        max={99}
        {...pickerModalProps({
          title: i18n.t("whoShared"),
          doneLabel: i18n.t("confirm2"),
        })}
        placeholder={i18n.t("placeholderSharedBetween")}
        {...pickerFieldProps({ variant: "row" })}
        containerStyle={styles.hiddenPicker}
        style={styles.hiddenPicker}
      />
    ) : null;

  const showLocalPrice = !!(
    settings.askAiForGoodPrices &&
    inputs.description.value &&
    inputs.currency.value &&
    inputs.country.value
  );

  const expenseFormGridItems = [
    {
      key: "essentials",
      column: "left" as const,
      render: () => (
        <>
          {essentialsCard}
          {advancedToggle}
        </>
      ),
    },
    {
      key: "details",
      column: "right" as const,
      render: () =>
        !hideAdvanced ? (
          <Animated.View entering={FadeInDown.duration(220)}>
            {detailsCard}
          </Animated.View>
        ) : null,
    },
    {
      key: "split",
      column: "left" as const,
      render: () =>
        !hideAdvanced && (hasSplitCard || sharedBetweenPicker) ? (
          <Animated.View entering={FadeInDown.duration(220)}>
            {hasSplitCard && (
              <FormCard>
                {whoPaidRow}
                {splitTypeRow}
                {splitRows}
                {splitBetweenAllRow}
                {paidBackRow}
              </FormCard>
            )}
            {sharedBetweenPicker}
          </Animated.View>
        ) : null,
    },
    {
      key: "local-price",
      column: "right" as const,
      render: () =>
        !hideAdvanced && showLocalPrice ? (
          <ControlFrame
            layout={layout}
            testID="expense-form-get-local-price-frame"
          >
            <ActionRow
              testID="expense-form-get-local-price"
              label={i18n.t("getLocalPriceTitle")}
              hint={getLocalPriceRowHint}
              imageIconSource={require("../../assets/chatgpt-logo.jpeg")}
              onPress={askChatGPTHandler}
              showChevron={false}
              style={styles.flushAction}
            />
          </ControlFrame>
        ) : null,
    },
  ];

  // With the options closed there is nothing for a second column.
  const isSingleColumn =
    hideAdvanced || layout.orientation !== "landscape" || layout.isDesktop;

  return (
    <ModalForm>
      <ModalScreenHeader
        title={i18n.t(isEditing ? "editExp" : "addExp")}
        leading={leading}
        onLeadingPress={onCancel}
        leadingTestID="expense-form-close"
        trailing={
          onDelete ? (
            <View style={styles.headerAction}>
              <RoundIconButton
                testID="expense-form-delete"
                icon="trash-outline"
                tone="danger"
                size={36}
                accessibilityLabel={i18n.t("delete")}
                onPress={onDelete}
              />
            </View>
          ) : undefined
        }
      />
      <ScrollView
        testID="expense-form-scroll"
        style={styles.scroll}
        contentContainerStyle={{
          padding: blockGap,
          paddingBottom: layout.space(6),
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View
          style={[
            { gap: blockGap },
            // One column reads best at the width of a phone, also on an iPad.
            isSingleColumn && controlWidthStyle(layout),
          ]}
        >
          <ResponsiveGrid
            testID="expense-form-grid"
            layout={layout}
            multiColumnWhen="landscape"
            singleColumn={hideAdvanced}
            itemGap={blockGap}
            items={expenseFormGridItems}
          />
          {freeExpensesLeft !== null ? (
            <ControlFrame layout={layout}>
              <FreeLimitNotice
                source="expense_limit"
                text={i18n.t("freeLimitExpenses", { count: freeExpensesLeft })}
              />
            </ControlFrame>
          ) : null}
        </View>
      </ScrollView>
      <FormFooter
        label={submitButtonLabel}
        onPress={debouncedSubmit}
        actionTestID="expense-form-submit"
        error={formIsInvalid ? i18n.t("invalidInput") : null}
        errorTestID="expense-form-error"
      />
      <DatePickerModal
        showDatePickerRange={showDatePickerRange}
        startDate={startDate}
        endDate={endDate}
        onCancelRange={onCancelRange}
        onConfirmRange={onConfirmRange}
      />
    </ModalForm>
  );
};

export default ExpenseForm;

const CATEGORY_CHIP = scaled(40);
const CATEGORY_BADGE = scaled(16);

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  headerAction: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginLeft: FORM_ROW_INSET,
    backgroundColor: Colors.line,
  },
  invalidText: {
    color: Colors.negativeText,
  },

  amountBlock: {
    paddingHorizontal: FORM_ROW_INSET,
    paddingTop: 14,
    paddingBottom: 12,
  },
  amountLabel: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  amountField: {
    flex: 1,
  },
  // The one number the screen is about: no frame, just the figure.
  amountInput: {
    minHeight: scaled(56),
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: "transparent",
    fontWeight: "700",
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  amountNotes: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 12,
  },
  amountNote: {
    ...Type.subhead,
    color: Colors.ink2,
    fontVariant: ["tabular-nums"],
  },

  descriptionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingLeft: FORM_ROW_INSET,
    paddingRight: FORM_ROW_INSET,
  },
  categoryButton: {
    width: CATEGORY_CHIP,
    height: CONTROL_HEIGHT,
    justifyContent: "center",
  },
  // Says that the chip opens a list, which a bare icon would not.
  categoryBadge: {
    position: "absolute",
    right: -5,
    bottom: (CONTROL_HEIGHT - CATEGORY_CHIP) / 2 - 5,
    width: CATEGORY_BADGE,
    height: CATEGORY_BADGE,
    borderRadius: CATEGORY_BADGE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
  },
  descriptionField: {
    flex: 1,
  },

  rangeNote: {
    ...Type.footnote,
    color: Colors.ink2,
    paddingHorizontal: FORM_ROW_INSET,
    paddingBottom: 12,
  },
  countryFlag: {
    borderRadius: 2,
  },
  // A line around the flag: the white of a flag would be lost on the card.
  countryFlagFrame: {
    borderRadius: 3,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
  },
  switchRow: {
    minHeight: CONTROL_HEIGHT,
    paddingLeft: FORM_ROW_INSET,
    paddingRight: 12,
    paddingVertical: 8,
  },
  rowSpinner: {
    alignSelf: "flex-end",
    marginRight: FORM_ROW_INSET,
  },
  placeholderAsValue: {
    color: Colors.ink,
  },

  splitRows: {
    paddingHorizontal: FORM_ROW_INSET,
    paddingVertical: 6,
  },
  splitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: CONTROL_HEIGHT,
  },
  splitWho: {
    flex: 1,
  },
  splitName: {
    ...Type.callout,
  },
  splitCalcAmount: {
    ...Type.caption,
    color: Colors.ink3,
    fontVariant: ["tabular-nums"],
  },
  splitField: {
    width: scaled(104),
  },
  splitInput: {
    minHeight: scaled(40),
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.sunken,
    borderColor: "transparent",
    textAlign: "right",
    fontSize: scaled(16),
    fontVariant: ["tabular-nums"],
  },
  splitSymbol: {
    ...Type.callout,
    color: Colors.ink2,
    minWidth: scaled(18),
    maxWidth: scaled(44),
  },
  splitError: {
    ...Type.footnote,
    color: Colors.negativeText,
    paddingTop: 2,
    paddingBottom: 8,
  },
  cardAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: CONTROL_HEIGHT,
    paddingHorizontal: FORM_ROW_INSET,
  },
  cardActionText: {
    ...Type.callout,
    color: Colors.brand2,
    flexShrink: 1,
  },
  paidBack: {
    paddingHorizontal: FORM_ROW_INSET,
    paddingVertical: 10,
  },
  settledNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  settledNoteText: {
    ...Type.footnote,
    color: Colors.ink2,
    flex: 1,
  },
  hiddenPicker: {
    maxHeight: 0,
    maxWidth: 0,
    opacity: 0,
  },
  flushAction: {
    marginBottom: 0,
  },
});
