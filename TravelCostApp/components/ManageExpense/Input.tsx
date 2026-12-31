/* eslint-disable react/react-in-jsx-scope */
import React, {
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import PropTypes from "prop-types";

import {
  Colors,
  CONTROL_HEIGHT,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

/**
 * The text field of the forms: what it is for above it, and a white well
 * for the value.
 */
const Input = ({
  label = undefined,
  style = undefined,
  textInputConfig,
  invalid = false,
  autoFocus = false,
  inputStyle = undefined,
  inputAccessoryViewID = undefined,
  placeholder = "",
  editable = true,
  selectTextOnFocus = true,
}) => {
  // The button above iOS number pads says "Done" in every language without this.
  // Spread, because React Native's types do not list the prop.
  const numberPadButton = { inputAccessoryViewButtonLabel: i18n.t("done") };
  const inputStyles = [styles.input, inputStyle];
  if (textInputConfig && textInputConfig.multiline) {
    inputStyles.push(styles.inputMultiline);
  }

  return (
    <View style={style}>
      {label ? (
        <Text style={[styles.label, invalid && styles.invalidLabel]}>
          {label}
        </Text>
      ) : null}
      <TextInput
        style={[inputStyles, invalid && styles.invalidInput]}
        returnKeyLabel={i18n.t("done")}
        returnKeyType="done"
        onSubmitEditing={Keyboard.dismiss}
        placeholderTextColor={Colors.ink3}
        selectionColor={Colors.brand2}
        cursorColor={Colors.brand2}
        {...numberPadButton}
        {...textInputConfig}
        autoFocus={autoFocus}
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
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  textInputConfig: PropTypes.object.isRequired,
  invalid: PropTypes.bool,
  inputAccessoryViewID: PropTypes.string,
  autoFocus: PropTypes.bool,
  inputStyle: PropTypes.any,
  placeholder: PropTypes.string,
  editable: PropTypes.bool,
  selectTextOnFocus: PropTypes.bool,
};

const styles = StyleSheet.create({
  label: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    marginBottom: 6,
    marginLeft: 4,
  },
  input: {
    minHeight: CONTROL_HEIGHT,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
    color: Colors.ink,
    fontSize: scaled(17),
  },
  inputMultiline: {
    minHeight: scaled(100),
    textAlignVertical: "top",
  },
  invalidLabel: {
    color: Colors.negativeText,
  },
  invalidInput: {
    borderColor: Colors.negative,
    backgroundColor: Colors.negativeTint,
  },
});
