/* eslint-disable @typescript-eslint/no-var-requires */
import React, { useContext, useMemo, useState } from "react";
import { View } from "react-native";

import DropDownPicker from "react-native-dropdown-picker";
import * as i18nIsoCountries from "i18n-iso-countries";

import { i18n } from "../../i18n/i18n";
import * as Localization from "expo-localization";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";
import { pickerFieldProps, pickerModalProps } from "../UI/picker-modal";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import { ExpensesContext } from "../../store/expenses-context";
import { UserContext } from "../../store/user-context";
import { normalizeCountryKey } from "../../util/expense-form-inputs";
import {
  buildPinnedPickerDropdownItems,
  getRecentPickerCountries,
  pickerCountryName,
} from "../../util/picker-recent-items";

const countries = require("i18n-iso-countries");

i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/en.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/de.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/fr.json"));
i18nIsoCountries.registerLocale(require("i18n-iso-countries/langs/ru.json"));

const CountryPicker = ({
  countryValue,
  setCountryValue,
  onChangeValue,
  placeholder,
  valid = true,
  variant = "field" as "field" | "row",
}) => {
  const expCtx = useContext(ExpensesContext);
  const userCtx = useContext(UserContext);

  const CC = useMemo(() => {
    const locale = Localization.getLocales()[0]?.languageCode ?? "en";
    const normalized = locale.slice(0, 2);
    return ["de", "en", "fr", "ru"].includes(normalized) ? normalized : "en";
  }, []);

  const allCountryOptions = useMemo(() => {
    const nonEnglish = CC !== "en";

    return Object.keys(countries.getNames("en")).map((code) => {
      const label = pickerCountryName(
        `${countries.getName(code, "en")}`,
        nonEnglish ? countries.getName(code, CC) : undefined
      );

      return {
        label,
        value: label,
        countryCode: code,
      };
    });
  }, [CC]);

  // The parent holds an English name at first and the value of a list item
  // after a pick: both start with the English name.
  const currentCode = useMemo(
    () => normalizeCountryKey(countryValue?.split("- ")[0] ?? ""),
    [countryValue]
  );

  // As text, so that the list stays the same list while the Expenses reload.
  const recentCodes = useMemo(
    () =>
      getRecentPickerCountries(expCtx.expenses, userCtx.lastCountry)
        .map(normalizeCountryKey)
        .join("|"),
    [expCtx.expenses, userCtx.lastCountry]
  );

  // The country of the field first, then the recent ones, then a line and
  // every other country. Each country stands in the list once, so a search
  // finds it once.
  const { items, currentItem } = useMemo(() => {
    const optionByCode = new Map(
      allCountryOptions.map((option) => [option.countryCode, option])
    );
    const pinnedCodes = [currentCode, ...recentCodes.split("|")].filter(
      (code, index, codes) =>
        optionByCode.has(code) && codes.indexOf(code) === index
    );
    return {
      items: buildPinnedPickerDropdownItems(
        pinnedCodes.map((code) => optionByCode.get(code)),
        allCountryOptions.filter(
          (option) => !pinnedCodes.includes(option.countryCode)
        )
      ),
      currentItem: optionByCode.get(currentCode),
    };
  }, [allCountryOptions, currentCode, recentCodes]);

  const [open, setOpen] = useState(false);

  return (
    <View>
      <DropDownPicker
        open={open}
        // The list item of the country, so that it is ticked and shown in
        // every language. A country the list does not know stays as it is.
        value={currentItem ? currentItem.value : countryValue}
        items={items}
        listMode="MODAL"
        {...pickerModalProps({
          searchPlaceholder: i18n.t("countrySearchPlaceholder"),
        })}
        setOpen={setOpen}
        onOpen={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        onClose={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        onSelectItem={(item) => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          if (item.value && item.value !== "__separator__") {
            trackEvent(VexoEvents.COUNTRY_PICKED, {
              country: item.value,
            });
          }
        }}
        onChangeValue={onChangeValue}
        setValue={setCountryValue}
        // Shown for the moment before the list knows its value: the same
        // text. Without a country, the label beside the field already says
        // "Country".
        placeholder={
          currentItem?.label || placeholder || i18n.t("countryNotSet")
        }
        {...pickerFieldProps({
          valid,
          variant,
          placeholderIsHint: !currentItem && !placeholder,
        })}
      />
    </View>
  );
};

export default CountryPicker;

CountryPicker.propTypes = {
  countryValue: PropTypes.string.isRequired,
  setCountryValue: PropTypes.func.isRequired,
  onChangeValue: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  valid: PropTypes.bool,
  /** "row" is the value of a FormRow, "field" stands alone like a text field. */
  variant: PropTypes.oneOf(["field", "row"]),
};
