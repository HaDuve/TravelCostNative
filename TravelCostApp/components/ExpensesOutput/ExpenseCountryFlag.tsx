import React from "react";
import { countryToAlpha2 } from "country-to-iso";
import CountryFlag from "react-native-country-flag";
import PropTypes from "prop-types";
import { View } from "react-native";

import { scaled } from "../../constants/theme";

/** Flag of the country an Expense was made in; nothing for an unknown country. */
const ExpenseCountryFlag = ({
  countryName,
  style = undefined,
  containerStyle = undefined,
  size = 20,
}) => {
  if (!countryName) return <></>;
  const countryCode = countryToAlpha2(countryName);
  if (!countryCode) return <></>;
  return (
    <View style={containerStyle}>
      <CountryFlag isoCode={countryCode} size={scaled(size)} style={style} />
    </View>
  );
};

export default ExpenseCountryFlag;
ExpenseCountryFlag.propTypes = {
  countryName: PropTypes.string,
  style: PropTypes.object,
  containerStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  /** Height of the flag in points, before the iPad and Mac scale. */
  size: PropTypes.number,
};
