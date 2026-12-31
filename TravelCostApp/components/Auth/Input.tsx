import React, { forwardRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import {
  Colors,
  CONTROL_HEIGHT,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

type AuthInputProps = {
  label: string;
  value: string;
  onUpdateValue: (value: string) => void;
  /** A password: hidden until the eye is pressed. */
  secure?: boolean;
  isInvalid?: boolean;
  /** Shown below the field while it is invalid. */
  isInvalidInfoText?: string;
  testID?: string;
} & Pick<
  TextInputProps,
  | "keyboardType"
  | "textContentType"
  | "autoComplete"
  | "autoCapitalize"
  | "importantForAutofill"
  | "returnKeyType"
  | "onSubmitEditing"
>;

/** A field of the sign-in form: its label above a white well. */
const Input = forwardRef<TextInput, AuthInputProps>(function Input(
  {
    label,
    keyboardType,
    secure = false,
    onUpdateValue,
    value,
    isInvalid = false,
    isInvalidInfoText,
    textContentType,
    autoComplete,
    autoCapitalize = "none",
    importantForAutofill,
    returnKeyType,
    testID,
    onSubmitEditing = undefined,
  },
  ref,
) {
  const [isFocused, setIsFocused] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const hasValue = !!value && value.length > 0;

  return (
    <View style={styles.container}>
      <Text style={[styles.label, isInvalid && styles.labelInvalid]}>
        {label}
      </Text>
      <View
        style={[
          styles.well,
          isFocused && styles.wellFocused,
          isInvalid && styles.wellInvalid,
        ]}
      >
        <TextInput
          ref={ref}
          style={styles.input}
          accessibilityLabel={label}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          spellCheck={false}
          keyboardType={keyboardType}
          secureTextEntry={secure && !isRevealed}
          onChangeText={onUpdateValue}
          value={value}
          textContentType={textContentType}
          autoComplete={autoComplete}
          importantForAutofill={importantForAutofill}
          returnKeyType={returnKeyType}
          testID={testID}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          cursorColor={Colors.brand2}
          selectionColor={Colors.brand2}
        />
        {secure ? (
          <Pressable
            testID={testID ? `${testID}-reveal` : undefined}
            accessibilityRole="button"
            accessibilityLabel={i18n.t(
              isRevealed ? "authHidePassword" : "authShowPassword",
            )}
            hitSlop={10}
            onPress={() => setIsRevealed((revealed) => !revealed)}
            style={({ pressed }) => [styles.trailing, pressed && Pressed.dim]}
          >
            <Ionicons
              name={isRevealed ? "eye-off-outline" : "eye-outline"}
              size={scaled(20)}
              color={Colors.ink3}
            />
          </Pressable>
        ) : hasValue && isFocused ? (
          <Pressable
            testID={testID ? `${testID}-clear` : undefined}
            accessibilityRole="button"
            accessibilityLabel={`${i18n.t("reset")}: ${label}`}
            hitSlop={10}
            onPress={() => onUpdateValue("")}
            style={({ pressed }) => [styles.trailing, pressed && Pressed.dim]}
          >
            <Ionicons
              name="close-circle"
              size={scaled(20)}
              color={Colors.ink4}
            />
          </Pressable>
        ) : null}
      </View>
      {isInvalid && isInvalidInfoText ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {isInvalidInfoText}
        </Text>
      ) : null}
    </View>
  );
});

export default Input;

Input.propTypes = {
  label: PropTypes.string,
  keyboardType: PropTypes.string,
  secure: PropTypes.bool,
  onUpdateValue: PropTypes.func.isRequired,
  value: PropTypes.string.isRequired,
  isInvalid: PropTypes.bool,
  isInvalidInfoText: PropTypes.string,
  textContentType: PropTypes.string,
  autoComplete: PropTypes.string,
  autoCapitalize: PropTypes.string,
  importantForAutofill: PropTypes.string,
  returnKeyType: PropTypes.string,
  testID: PropTypes.string,
  onSubmitEditing: PropTypes.func,
} as any;

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    marginLeft: 4,
  },
  labelInvalid: {
    color: Colors.negativeText,
  },
  well: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: CONTROL_HEIGHT,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
  },
  wellFocused: {
    borderColor: Colors.brand2,
  },
  wellInvalid: {
    borderColor: Colors.negative,
  },
  input: {
    flex: 1,
    alignSelf: "stretch",
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Colors.ink,
    fontSize: scaled(17),
  },
  trailing: {
    alignSelf: "stretch",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  error: {
    ...Type.footnote,
    color: Colors.negativeText,
    marginLeft: 4,
  },
});
