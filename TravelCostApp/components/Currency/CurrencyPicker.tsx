/* eslint-disable @typescript-eslint/no-var-requires */
import { StyleSheet, View } from "react-native";

import React, { useMemo, useState, useEffect, useContext } from "react";
import DropDownPicker from "react-native-dropdown-picker";
import * as i18nIsoCountries from "i18n-iso-countries";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import * as Localization from "expo-localization";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";
import { pickerModalProps } from "../UI/picker-modal";
import { getCurrencySymbol } from "../../util/currencySymbol";
import { dynamicScale } from "../../util/scalingUtil";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import { ExpensesContext } from "../../store/expenses-context";
import { UserContext } from "../../store/user-context";
import {
  buildPinnedPickerDropdownItems,
  getRecentPickerCurrencies,
  normalizePickerCurrencyKey,
} from "../../util/picker-recent-items";

const countryToCurrency = require("country-to-currency");
const countries = require("i18n-iso-countries");

i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/en.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/de.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/fr.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/ru.json"));

const CurrencyPicker = ({
  countryValue,
  setCountryValue,
  onChangeValue,
  placeholder,
  valid = true,
  isPlain = false,
}) => {
  const surfaceColor = isPlain
    ? GlobalStyles.colors.backgroundColor
    : GlobalStyles.colors.gray500;
  const expCtx = useContext(ExpensesContext);
  const userCtx = useContext(UserContext);

  const CC = useMemo(() => {
    const locale = Localization.getLocales()[0]?.languageCode ?? "en";
    const normalized = locale.slice(0, 2);
    return ["de", "en", "fr", "ru"].includes(normalized) ? normalized : "en";
  }, []);

  const allCountryOptions = useMemo(() => {
    const nonEnglish = CC !== "en";
    const nonEnglishCountryString = (code: string) =>
      nonEnglish ? ` - ${countries.getName(code, CC)}` : "";

    return Object.keys(countries.getNames("en")).map((code) => {
      const label = `${countryToCurrency[code]} | ${getCurrencySymbol(
        countryToCurrency[code]
      )} - ${countries.getName(code, "en")}${nonEnglishCountryString(code)}`;

      return {
        label,
        value: label,
        currencyCode: countryToCurrency[code],
      };
    });
  }, [CC]);

  const memoizedItems = useMemo(() => {
    const recentCurrencies = getRecentPickerCurrencies(
      expCtx.expenses,
      userCtx.lastCurrency
    );

    const recentItems = recentCurrencies
      .map((currency) => {
        const currencyKey = normalizePickerCurrencyKey(currency);
        return allCountryOptions.find(
          (option) =>
            normalizePickerCurrencyKey(option.currencyCode) === currencyKey
        );
      })
      .filter((item): item is (typeof allCountryOptions)[number] => item != null)
      .map((option) => {
        const shortLabel = `${option.currencyCode} | ${getCurrencySymbol(
          option.currencyCode
        )}`;
        return {
          ...option,
          label: shortLabel,
          value: shortLabel,
        };
      });

    return buildPinnedPickerDropdownItems(recentItems, allCountryOptions);
  }, [allCountryOptions, expCtx.expenses, userCtx.lastCurrency]);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(memoizedItems);

  useEffect(() => {
    setItems(memoizedItems);
  }, [memoizedItems]);

  return (
    <View style={isPlain ? undefined : styles.container}>
      <DropDownPicker
        open={open}
        value={countryValue}
        items={items}
        listMode="MODAL"
        {...pickerModalProps({
          searchPlaceholder: i18n.t("currencySearchPlaceholder"),
        })}
        setOpen={setOpen}
        autoScroll
        onOpen={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        onClose={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        onSelectItem={(item) => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          const currency = item.value?.split(" | ")[0]?.trim();
          if (currency && item.value !== "__separator__") {
            trackEvent(VexoEvents.CURRENCY_PICKED, {
              currency: currency,
            });
          }
        }}
        onChangeValue={onChangeValue}
        setValue={setCountryValue}
        setItems={setItems}
        placeholder={placeholder ? placeholder : i18n.t("currencyLabel")}
        containerStyle={{
          backgroundColor: surfaceColor,
          ...(!isPlain && {
            marginHorizontal: "1%",
            paddingHorizontal: "1%",
            paddingRight: "2%",
          }),
        }}
        style={{
          ...(isPlain ? { paddingHorizontal: 0 } : { paddingLeft: "-20%" }),
          borderRadius: 0,
          borderWidth: 0,
          borderBottomWidth: 1,
          backgroundColor: valid
            ? surfaceColor
            : GlobalStyles.colors.error50,
          borderColor: GlobalStyles.colors.gray700,
        }}
        textStyle={{
          color: GlobalStyles.colors.textColor,
          ...(isPlain && { fontSize: dynamicScale(18, false, 0.5) }),
        }}
      />
    </View>
  );
};

export default CurrencyPicker;

CurrencyPicker.propTypes = {
  countryValue: PropTypes.string.isRequired,
  setCountryValue: PropTypes.func.isRequired,
  onChangeValue: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  valid: PropTypes.bool,
  /** Lines up with plain inputs instead of sitting in a gray card. */
  isPlain: PropTypes.bool,
};

const styles = StyleSheet.create({
  container: { flex: 1, margin: 10 },
  dropDownPickerContainer: {},
  dropDownPicker: {},
  dropDownPickerText: {},
});
