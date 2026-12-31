import React, { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, TextInput, View } from "react-native";
import PropTypes from "prop-types";

import { Colors, Elevation, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import {
  secureStoreGetItem,
  secureStoreSetItem,
} from "../../store/secure-storage";
import ActionRow from "../UI/ActionRow";
import Input from "./Input";

const ICON_SIZE = scaled(72);

/** The sign-in and the sign-up form: who you are, then one button. */
function AuthForm({
  isLogin,
  onSubmit,
  credentialsInvalid,
  isConnected,
  isCompact = false,
  onFieldEdited = undefined,
}) {
  const [enteredEmail, setEnteredEmail] = useState("");
  const [enteredName, setenteredName] = useState("");
  const [enteredPassword, setEnteredPassword] = useState("");
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  async function loadLastEmail() {
    const lastEmail = await secureStoreGetItem("lastEmail");
    if (lastEmail !== null) {
      setEnteredEmail(lastEmail);
    }
  }

  useEffect(() => {
    if (!isLogin) return;
    loadLastEmail();
  }, []);

  const {
    name: nameIsInvalid,
    email: emailIsInvalid,
    password: passwordIsInvalid,
  } = credentialsInvalid;

  function updateInputValueHandler(inputType, enteredValue) {
    onFieldEdited?.(inputType);
    switch (inputType) {
      case "email":
        setEnteredEmail(enteredValue);
        break;
      case "name":
        setenteredName(enteredValue);
        break;
      case "password":
        setEnteredPassword(enteredValue);
        break;
    }
  }

  async function submitHandler() {
    await secureStoreSetItem("lastEmail", enteredEmail);
    await onSubmit({
      name: enteredName,
      email: enteredEmail,
      password: enteredPassword,
    });
  }

  return (
    <View style={styles.form}>
      <View style={styles.intro}>
        {/* while typing, the fields and the button get the room above the keyboard */}
        {!isCompact && (
          <View style={styles.iconShadow}>
            <Image
              testID="auth-app-icon"
              accessibilityIgnoresInvertColors
              source={require("../../assets/icon2.png")}
              style={styles.icon}
            />
          </View>
        )}
        <Text accessibilityRole="header" style={styles.title}>
          {isLogin ? i18n.t("authLoginTitle") : i18n.t("createAccountText")}
        </Text>
        {!isCompact && (
          <Text testID="auth-subtitle" style={styles.subtitle}>
            {isLogin
              ? i18n.t("authLoginSubtitle")
              : i18n.t("authSignupSubtitle")}
          </Text>
        )}
      </View>

      <View style={styles.fields}>
        {!isLogin && (
          <Input
            label={i18n.t("nameLabel")}
            onUpdateValue={updateInputValueHandler.bind(this, "name")}
            value={enteredName}
            secure={false}
            keyboardType="default"
            autoCapitalize="words"
            isInvalid={nameIsInvalid}
            isInvalidInfoText={i18n.t("nameInvalidInfoText")}
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            testID="auth-name-input"
          />
        )}
        <Input
          ref={emailRef}
          label={i18n.t("emailLabel")}
          onUpdateValue={updateInputValueHandler.bind(this, "email")}
          value={enteredEmail}
          secure={false}
          keyboardType="email-address"
          isInvalid={emailIsInvalid}
          isInvalidInfoText={i18n.t("emailInvalidInfoText")}
          textContentType="username"
          autoComplete="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          testID="auth-email-input"
          importantForAutofill="yes"
        />
        <Input
          ref={passwordRef}
          label={i18n.t("passwordLabel")}
          onUpdateValue={updateInputValueHandler.bind(this, "password")}
          secure
          keyboardType="default"
          value={enteredPassword}
          isInvalid={passwordIsInvalid}
          isInvalidInfoText={i18n.t("passwordInvalidInfoText")}
          textContentType={isLogin ? "password" : "newPassword"}
          autoComplete={isLogin ? "password" : "new-password"}
          importantForAutofill="yes"
          returnKeyType="go"
          onSubmitEditing={submitHandler}
          testID="auth-password-input"
        />
      </View>

      <View style={styles.submit}>
        <ActionRow
          testID="auth-submit"
          tier="primary"
          label={isLogin ? i18n.t("loginText") : i18n.t("createAccountText")}
          showChevron={false}
          onPress={submitHandler}
          style={!isConnected && styles.submitOffline}
        />
        {!isConnected && (
          <Text testID="auth-offline-note" style={styles.offlineNote}>
            {i18n.t("noConnection")}
          </Text>
        )}
      </View>
    </View>
  );
}

export default AuthForm;

AuthForm.propTypes = {
  isLogin: PropTypes.bool.isRequired,
  onSubmit: PropTypes.func.isRequired,
  credentialsInvalid: PropTypes.object.isRequired,
  isConnected: PropTypes.bool,
  /** Without the app icon and the line below the title. */
  isCompact: PropTypes.bool,
  /** Called with "name", "email" or "password" when that field changes. */
  onFieldEdited: PropTypes.func,
};

const styles = StyleSheet.create({
  form: {
    gap: 28,
  },
  intro: {
    alignItems: "center",
  },
  iconShadow: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE * 0.225,
    backgroundColor: Colors.surface,
    marginBottom: 20,
    ...Elevation.raised,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE * 0.225,
  },
  title: {
    ...Type.title1,
    textAlign: "center",
  },
  subtitle: {
    ...Type.subhead,
    color: Colors.ink2,
    textAlign: "center",
    marginTop: 6,
    maxWidth: 320,
  },
  fields: {
    gap: 16,
  },
  submit: {
    gap: 10,
  },
  submitOffline: {
    opacity: 0.6,
  },
  offlineNote: {
    ...Type.footnote,
    color: Colors.ink2,
    textAlign: "center",
  },
});
