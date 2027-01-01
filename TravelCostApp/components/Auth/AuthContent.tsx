import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Pressed, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useKeyboardVisible } from "../../hooks/useKeyboardVisible";
import { useLayoutProfile } from "../../store/layout-context";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import AuthForm from "./AuthForm";

/** The widest the form gets, on an iPad or a Mac. */
const FORM_MAX_WIDTH = 420;

const NOTHING_INVALID = { name: false, email: false, password: false };

type AuthContentProps = {
  isLogin?: boolean;
  isConnected?: boolean;
  onAuthenticate: (credentials: {
    name: string;
    email: string;
    password: string;
  }) => void | Promise<void>;
  /** Why the last attempt failed, shown below the password. */
  authError?: string | null;
  /** Called when the Traveller starts to correct what was entered. */
  onAuthErrorDismissed?: () => void;
};

/** A sign-in or sign-up screen: the form and the way to the other one. */
function AuthContent({
  isLogin,
  onAuthenticate,
  isConnected,
  authError = null,
  onAuthErrorDismissed,
}: AuthContentProps) {
  const navigation =
    useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();
  // With the keyboard up, the fields and the button are what has to fit.
  const isTyping = useKeyboardVisible();

  const [credentialsInvalid, setCredentialsInvalid] = useState(NOTHING_INVALID);

  /** A field that is being corrected no longer shows what was wrong with it. */
  function fieldEditedHandler(field: keyof typeof NOTHING_INVALID) {
    setCredentialsInvalid((invalid) =>
      invalid[field] ? { ...invalid, [field]: false } : invalid,
    );
    if (authError) onAuthErrorDismissed?.();
  }

  function switchAuthModeHandler() {
    trackEvent(VexoEvents.AUTH_MODE_SWITCHED, {
      fromMode: isLogin ? "login" : "signup",
      toMode: isLogin ? "signup" : "login",
    });
    if (isLogin) {
      navigation.replace("Signup");
    } else {
      navigation.replace("Login");
    }
  }

  async function submitHandler(credentials: {
    name: string;
    email: string;
    password: string;
  }) {
    let { name, email, password } = credentials;

    name = name.trim();
    email = email.trim();
    password = password.trim();

    const nameIsValid = name?.length > 0 && name?.length < 256;
    const emailIsValid = email.includes("@") && email.includes(".");
    const passwordIsValid = password?.length > 5;

    if ((!nameIsValid || !emailIsValid || !passwordIsValid) && !isLogin) {
      // Each field says below itself what is wrong with it.
      setCredentialsInvalid({
        name: !nameIsValid,
        email: !emailIsValid,
        password: !passwordIsValid,
      });
      return;
    }
    setCredentialsInvalid(NOTHING_INVALID);

    // Track auth form submission
    trackEvent(VexoEvents.AUTH_FORM_SUBMITTED, {
      isLogin: isLogin,
      email: email,
    });

    await onAuthenticate({ name, email, password });
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        testID="auth-scroll"
        style={styles.screen}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          isTyping && styles.contentTyping,
          {
            paddingHorizontal: layout.space(4),
            paddingTop: insets.top + layout.space(isTyping ? 2 : 5),
            paddingBottom: insets.bottom + layout.space(5),
          },
        ]}
      >
        <View testID="auth-content" style={styles.column}>
          <AuthForm
            isLogin={isLogin}
            isConnected={isConnected}
            isCompact={isTyping}
            onSubmit={submitHandler}
            onFieldEdited={fieldEditedHandler}
            credentialsInvalid={credentialsInvalid}
            authError={authError}
          />
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>
              {isLogin ? i18n.t("noAccountText") : i18n.t("alreadyAccountText")}
            </Text>
            <Pressable
              testID="auth-switch-mode"
              accessibilityRole="button"
              hitSlop={12}
              onPress={switchAuthModeHandler}
              style={({ pressed }) => pressed && Pressed.dim}
            >
              <Text style={styles.switchLink}>
                {isLogin ? i18n.t("createNewUser") : i18n.t("loginInstead")}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default AuthContent;

AuthContent.propTypes = {
  onAuthenticate: PropTypes.func.isRequired,
  isLogin: PropTypes.bool,
  isConnected: PropTypes.bool,
  authError: PropTypes.string,
  onAuthErrorDismissed: PropTypes.func,
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
  },
  contentTyping: {
    justifyContent: "flex-start",
  },
  column: {
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  switchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    columnGap: 6,
    rowGap: 4,
    marginTop: 28,
  },
  switchText: {
    ...Type.subhead,
    color: Colors.ink2,
  },
  switchLink: {
    ...Type.subheadStrong,
    color: Colors.brand2,
  },
});
