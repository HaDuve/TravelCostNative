/* eslint-disable @typescript-eslint/no-var-requires */
import { View } from "react-native";

import React, { useMemo, useState, useContext } from "react";
import DropDownPicker from "react-native-dropdown-picker";
import * as i18nIsoCountries from "i18n-iso-countries";

import { i18n } from "../../i18n/i18n";
import * as Localization from "expo-localization";
import * as Haptics from "expo-haptics";
import { pickerFieldProps, pickerModalProps } from "../UI/picker-modal";
import { getCurrencySymbol } from "../../util/currencySymbol";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import { ExpensesContext } from "../../store/expenses-context";
import { TripContext } from "../../store/trip-context";
import { UserContext } from "../../store/user-context";
import {
  buildPinnedPickerDropdownItems,
  getRecentPickerCurrencies,
  normalizePickerCurrencyKey,
  pickerCountryName,
} from "../../util/picker-recent-items";

const countryToCurrency = require("country-to-currency");
const countries = require("i18n-iso-countries");

i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/en.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/de.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/fr.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/ru.json"));

/** A currency as the field and the pinned rows show it: "USD | $". */
const currencyWithoutCountry = (code: string) =>
  `${code} | ${getCurrencySymbol(code)}`;

type CurrencyPickerProps = {
  /** What the list has chosen: a currency code or the value of a list item. */
  countryValue: string | null | undefined;
  setCountryValue: React.Dispatch<React.SetStateAction<string | null>>;
  onChangeValue?: (value: string | null) => void;
  placeholder?: string;
  valid?: boolean;
  /** "row" is the value of a FormRow, "field" stands alone like a text field. */
  variant?: "field" | "row";
  /** The row shows a currency code only, so its label gets most of the row. */
  shortValue?: boolean;
  /**
   * The currency code that the form will save. Not shown: the list has its
   * own value, and the tests of the form read this one.
   */
  inputCurrencyCode?: string;
};

const CurrencyPicker = ({
  countryValue,
  setCountryValue,
  onChangeValue,
  placeholder,
  valid = true,
  variant = "field",
  shortValue = false,
}: CurrencyPickerProps) => {
  const expCtx = useContext(ExpensesContext);
  const tripCtx = useContext(TripContext);
  const userCtx = useContext(UserContext);

  const CC = useMemo(() => {
    const locale = Localization.getLocales()[0]?.languageCode ?? "en";
    const normalized = locale.slice(0, 2);
    return ["de", "en", "fr", "ru"].includes(normalized) ? normalized : "en";
  }, []);

  const allCountryOptions = useMemo(() => {
    const nonEnglish = CC !== "en";

    return Object.keys(countries.getNames("en")).map((code) => {
      const label = `${countryToCurrency[code]} | ${getCurrencySymbol(
        countryToCurrency[code]
      )} - ${pickerCountryName(
        `${countries.getName(code, "en")}`,
        nonEnglish ? countries.getName(code, CC) : undefined
      )}`;

      return {
        label,
        value: label,
        currencyCode: countryToCurrency[code],
      };
    });
  }, [CC]);

  // The parent holds a currency code at first and the value of a list item
  // after a pick: both start with the code.
  const currentCode = normalizePickerCurrencyKey(
    countryValue?.split(" ")[0] ?? ""
  );
  const tripCode = normalizePickerCurrencyKey(tripCtx.tripCurrency);

  // As text, so that the list stays the same list while the Expenses reload.
  const recentCodes = useMemo(
    () =>
      getRecentPickerCurrencies(expCtx.expenses, userCtx.lastCurrency)
        .map(normalizePickerCurrencyKey)
        .join("|"),
    [expCtx.expenses, userCtx.lastCurrency]
  );

  // The currency of the field first, then the Trip currency and the recent
  // ones, each without a country, then a line and every country with its
  // currency.
  const items = useMemo(() => {
    const knownCodes = new Set(
      allCountryOptions.map((option) =>
        normalizePickerCurrencyKey(option.currencyCode)
      )
    );
    const pinnedCodes = [
      currentCode,
      tripCode,
      ...recentCodes.split("|"),
    ].filter(
      (code, index, codes) =>
        // The field may hold a currency that no country has. It is listed too.
        (knownCodes.has(code) || (code !== "" && code === currentCode)) &&
        codes.indexOf(code) === index
    );
    return buildPinnedPickerDropdownItems(
      pinnedCodes.map((code) => ({
        label: currencyWithoutCountry(code),
        value: currencyWithoutCountry(code),
        currencyCode: code,
      })),
      allCountryOptions
    );
  }, [allCountryOptions, currentCode, tripCode, recentCodes]);

  const [open, setOpen] = useState(false);

  return (
    <View>
      <DropDownPicker
        open={open}
        // The currency without a country: the field shows "USD | $" whichever
        // country it was picked by, and the first row of the list is ticked.
        value={currentCode ? currencyWithoutCountry(currentCode) : countryValue}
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
        // Shown for the moment before the list knows its value: the same text.
        placeholder={
          currentCode
            ? currencyWithoutCountry(currentCode)
            : placeholder || i18n.t("currencyLabel")
        }
        {...pickerFieldProps({ valid, variant, shortValue })}
      />
    </View>
  );
};

export default CurrencyPicker;
