/* eslint-disable react/react-in-jsx-scope */
import React, {
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GlobalStyles } from "../../constants/styles";
import PropTypes from "prop-types";
import { i18n } from "../../i18n/i18n";
import { dynamicScale } from "../../util/scalingUtil";

const Input = ({
  label,
  style,
  textInputConfig,
  invalid,
  autoFocus,
  inputStyle,
  inputAccessoryViewID,
  placeholder = "",
  editable = true,
  selectTextOnFocus = true,
  hasCurrency = false,
}) => {
  // The button above iOS number pads says "Done" in every language without this.
  // Spread, because React Native's types do not list the prop.
  const numberPadButton = { inputAccessoryViewButtonLabel: i18n.t("done") };
  const inputStyles = [
    styles.input,
    hasCurrency && styles.hasCurrencyStyle,
    inputStyle,
  ];
  if (textInputConfig && textInputConfig.multiline) {
    inputStyles.push(styles.inputMultiline);
  }

  return (
    <View style={[styles.inputContainer, style]}>
      <Text style={[styles.label, invalid && styles.invalidLabel]}>
        {label}
      </Text>
      <TextInput
        style={[inputStyles, invalid && styles.invalidInput]}
        returnKeyLabel={i18n.t("done")}
        returnKeyType="done"
        onSubmitEditing={Keyboard.dismiss}
        {...numberPadButton}
        {...textInputConfig}
        autoFocus={autoFocus ? autoFocus : false}
        editable={editable}
        selectTextOnFocus={selectTextOnFocus}
        autoCorrect={false}
        inputAccessoryViewID={inputAccessoryViewID}
        placeholder={placeholder}
        onChangeText={(entryValue) => {
          // replacing , with . for decimal-pad
          if (textInputConfig.keyboardType === "decimal-pad") {
            textInputConfig.onChangeText(entryValue.replace(",", "."));
          } else {
            textInputConfig.onChangeText(entryValue);
          }
        }}
      />
    </View>
  );
};

export default Input;

Input.propTypes = {
  label: PropTypes.string,
  style: PropTypes.object,
  textInputConfig: PropTypes.object.isRequired,
  invalid: PropTypes.bool,
  inputAccessoryViewID: PropTypes.string,
  autoFocus: PropTypes.bool,
  inputStyle: PropTypes.any,
  placeholder: PropTypes.string,
  editable: PropTypes.bool,
  selectTextOnFocus: PropTypes.bool,
  hasCurrency: PropTypes.bool,
};

const styles = StyleSheet.create({
  inputContainer: {
    marginHorizontal: dynamicScale(16),
    marginVertical: dynamicScale(4, true),
  },
  label: {
    fontSize: dynamicScale(12, false, 0.5),
    color: GlobalStyles.colors.textColor,
    marginBottom: dynamicScale(4, true),
  },
  input: {
    backgroundColor: GlobalStyles.colors.gray500,
    color: GlobalStyles.colors.primary700,
    padding: dynamicScale(6),
    borderRadius: 0,
    fontSize: dynamicScale(18, false, 0.5),
    borderBottomColor: GlobalStyles.colors.gray700,
    borderBottomWidth: 1,
    textAlign: "center",
  },
  hasCurrencyStyle: {
    paddingRight: dynamicScale(16),
    marginRight: dynamicScale(-10),
  },
  inputMultiline: {
    minHeight: dynamicScale(100, true),
    textAlignVertical: "top",
  },
  invalidLabel: {
    color: GlobalStyles.colors.error500,
  },
  invalidInput: {
    backgroundColor: GlobalStyles.colors.error50,
  },
});
