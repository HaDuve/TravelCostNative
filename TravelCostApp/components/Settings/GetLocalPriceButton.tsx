import { useState, useContext } from "react";
import { Alert, View, Text, StyleSheet, ScrollView } from "react-native";
import { DateTime } from "luxon";
import * as Haptics from "expo-haptics";
import { UserContext } from "../../store/user-context";
import { TripContext } from "../../store/trip-context";
import { NetworkContext } from "../../store/network-context";
import { SettingsContext } from "../../store/settings-context";
import { Colors, Type } from "../../constants/theme";
import Input from "../ManageExpense/Input";
import ActionRow from "../UI/ActionRow";
import AppModal from "../UI/AppModal";
import MoreOptionsToggle from "../UI/MoreOptionsToggle";
import PropTypes from "prop-types";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import { i18n } from "../../i18n/i18n";
import { getFormattedDate } from "../../util/date";
import { countryLabelForPicker } from "../../util/expense-form-inputs";
import { buildProfileLocalPriceGptParams } from "../../util/profile-local-price-submit";
import CurrencyPicker from "../Currency/CurrencyPicker";
import CountryPicker from "../Currency/CountryPicker";
import DatePickerContainer from "../UI/DatePickerContainer";
import DatePickerModal from "../UI/DatePickerModal";

const GetLocalPriceButton = ({ navigation, style }) => {
  const userCtx = useContext(UserContext);
  const tripCtx = useContext(TripContext);
  const netCtx = useContext(NetworkContext);
  const { settings } = useContext(SettingsContext);
  const isConnected = netCtx.isConnected;

  const defaultCountry = userCtx.lastCountry || "Germany";
  const defaultCurrency =
    userCtx.lastCurrency || tripCtx.tripCurrency || "EUR";
  const today = getFormattedDate(DateTime.now());

  const [showLocalPriceModal, setShowLocalPriceModal] = useState(false);
  const [productInput, setProductInput] = useState("");
  const [hideAdvanced, setHideAdvanced] = useState(true);
  const [currencyPickerValue, setCurrencyPickerValue] =
    useState(defaultCurrency);
  const [countryPickerValue, setCountryPickerValue] = useState(() =>
    countryLabelForPicker(defaultCountry),
  );
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [showDatePickerRange, setShowDatePickerRange] = useState(false);

  const syncAdvancedFieldsFromDefaults = (country, currency) => {
    const todayDate = getFormattedDate(DateTime.now());
    setCurrencyPickerValue(currency);
    setCountryPickerValue(countryLabelForPicker(country));
    setStartDate(todayDate);
    setEndDate(todayDate);
    setShowDatePickerRange(false);
  };

  const resetModalState = () => {
    setProductInput("");
    setHideAdvanced(true);
    syncAdvancedFieldsFromDefaults(defaultCountry, defaultCurrency);
  };

  const handleGetLocalPrice = () => {
    if (!isConnected) {
      Alert.alert(i18n.t("noConnection"), i18n.t("checkConnectionError"));
      return;
    }
    syncAdvancedFieldsFromDefaults(defaultCountry, defaultCurrency);
    setShowLocalPriceModal(true);
  };

  const toggleAdvancedHandler = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setHideAdvanced((current) => !current);
  };

  const openDatePickerRange = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(true);
  };

  const onCancelRange = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(false);
  };

  const onConfirmRange = (expenseOut) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDatePickerRange(false);
    const rangeStart = DateTime.fromJSDate(expenseOut.startDate).toJSDate();
    const rangeEnd = DateTime.fromJSDate(expenseOut.endDate).toJSDate();
    setStartDate(getFormattedDate(rangeStart));
    setEndDate(getFormattedDate(rangeEnd));
  };

  const handleLocalPriceSubmit = () => {
    if (!productInput.trim()) {
      Alert.alert(i18n.t("alertError"), i18n.t("getLocalPriceError"));
      return;
    }

    const params = buildProfileLocalPriceGptParams(
      productInput,
      { country: defaultCountry, currency: defaultCurrency },
      {
        countryPickerValue,
        currencyPickerValue,
        startDate,
        endDate,
      },
      !hideAdvanced,
    );

    trackEvent(VexoEvents.GET_LOCAL_PRICE_PROFILE_PRESSED, {
      product: params.product,
      currency: params.currency,
      country: params.country,
      inclusiveDayCount: params.inclusiveDayCount,
    });

    setShowLocalPriceModal(false);
    resetModalState();
    navigation.navigate("GPTDeal", params);
  };

  const handleModalClose = () => {
    setShowLocalPriceModal(false);
    resetModalState();
  };

  let dateIsRanged =
    startDate?.toString().slice(0, 10) !== endDate?.toString().slice(0, 10);
  if (!startDate || !endDate) {
    dateIsRanged = false;
  }

  if (!settings.askAiForGoodPrices) {
    return null;
  }

  return (
    <>
      <ActionRow
        testID="profile-get-local-price"
        label={i18n.t("getLocalPriceTitle")}
        hint={i18n.t("getLocalPriceHint")}
        imageIconSource={require("../../assets/chatgpt-logo.jpeg")}
        onPress={handleGetLocalPrice}
        showChevron={false}
        style={style}
      />

      <AppModal
        isVisible={showLocalPriceModal}
        onClose={handleModalClose}
        title={i18n.t("getLocalPriceModalTitle")}
        avoidKeyboard
        closeTestID="get-local-price-close"
      >
        <ScrollView
          style={styles.scroll}
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.modalSubtitle}>
            {i18n.t("getLocalPriceModalSubtitle")}
          </Text>

          <Input
            placeholder={i18n.t("getLocalPricePlaceholder")}
            autoFocus={true}
            selectTextOnFocus={false}
            textInputConfig={{
              value: productInput,
              onChangeText: setProductInput,
              multiline: false,
              returnKeyType: "done",
              accessibilityLabel: i18n.t("getLocalPricePlaceholder"),
              onSubmitEditing: handleLocalPriceSubmit,
            }}
          />

          <MoreOptionsToggle
            testID="get-local-price-advanced-toggle"
            expanded={!hideAdvanced}
            onPress={toggleAdvancedHandler}
          />

          {!hideAdvanced && (
            <View
              testID="get-local-price-advanced-options"
              style={styles.advanced}
            >
              <View>
                <Text style={styles.fieldLabel}>
                  {i18n.t("currencyLabel")}
                </Text>
                <CurrencyPicker
                  countryValue={currencyPickerValue}
                  setCountryValue={setCurrencyPickerValue}
                  placeholder={defaultCurrency}
                />
              </View>

              <View>
                <Text style={styles.fieldLabel}>
                  {i18n.t("countryLabel")}
                </Text>
                <CountryPicker
                  countryValue={countryPickerValue}
                  setCountryValue={setCountryPickerValue}
                  placeholder={countryLabelForPicker(defaultCountry)}
                />
              </View>

              <View>
                <Text style={styles.fieldLabel}>
                  {i18n.t("dateLabel")}
                </Text>
                <DatePickerContainer
                  openDatePickerRange={openDatePickerRange}
                  startDate={startDate}
                  endDate={endDate}
                  dateIsRanged={dateIsRanged}
                />
              </View>
            </View>
          )}
        </ScrollView>

        <ActionRow
          testID="get-local-price-submit"
          tier="primary"
          label={i18n.t("getLocalPriceSubmit")}
          icon="search-outline"
          onPress={handleLocalPriceSubmit}
          disabled={!productInput.trim()}
          showChevron={false}
          style={styles.submit}
        />

        {/* Inside the card: iOS does not present a second Modal next to an open one. */}
        <DatePickerModal
          showDatePickerRange={showDatePickerRange}
          startDate={startDate}
          endDate={endDate}
          onCancelRange={onCancelRange}
          onConfirmRange={onConfirmRange}
        />
      </AppModal>
    </>
  );
};

GetLocalPriceButton.propTypes = {
  navigation: PropTypes.object.isRequired,
  style: PropTypes.object,
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  submit: {
    marginTop: 12,
    marginBottom: 0,
  },
  modalSubtitle: {
    ...Type.callout,
    color: Colors.ink2,
    marginBottom: 14,
  },
  advanced: {
    gap: 12,
    paddingBottom: 4,
  },
  fieldLabel: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    marginLeft: 4,
    marginBottom: 6,
  },
});

export default GetLocalPriceButton;
