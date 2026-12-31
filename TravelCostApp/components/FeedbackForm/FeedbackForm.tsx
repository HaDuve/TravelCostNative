import React, { useState, useContext } from "react";
import {
  Text,
  StyleSheet,
  TextInput,
  Platform,
  ScrollView,
} from "react-native";
import * as Haptics from "expo-haptics";

import { i18n } from "../../i18n/i18n";

import PropTypes from "prop-types";
import ActionRow from "../UI/ActionRow";
import AppModal from "../UI/AppModal";
import { Colors, Radius, scaled, Type } from "../../constants/theme";
import { UserContext } from "../../store/user-context";
import { storeFeedback, FeedbackData } from "../../util/http";
import safeLogError from "../../util/error";
import Toast from "react-native-toast-message";
import Constants from "expo-constants";

const MAX_LENGTH = 1000;
/** The counter only appears once the limit is close enough to matter. */
const COUNTER_FROM = 800;

interface FeedbackFormProps {
  isVisible: boolean;
  onClose: () => void;
}

const FeedbackForm: React.FC<FeedbackFormProps> = ({ isVisible, onClose }) => {
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const userCtx = useContext(UserContext);

  const handleSubmit = async () => {
    if (isSubmitting || !feedbackText.trim()) {
      return;
    }

    setIsSubmitting(true);
    setHasFailed(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const feedbackData: FeedbackData = {
        uid: userCtx.userName || "anonymous",
        feedbackString: feedbackText.trim(),
        date: new Date().toISOString(),
        timestamp: Date.now(),
        userAgent: Platform.OS,
        version: Constants.expoConfig?.version || "unknown",
      };

      await storeFeedback(feedbackData);

      Toast.show({
        type: "success",
        text1: i18n.t("feedbackSuccessTitle"),
        text2: i18n.t("feedbackSuccessMessage"),
        position: "bottom",
      });

      setFeedbackText("");
      onClose();
    } catch (error) {
      safeLogError(error);
      // Inline, not a toast: toasts render behind an open modal.
      setHasFailed(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Keeps the text, so closing by accident loses nothing.
    setHasFailed(false);
    onClose();
  };

  return (
    <AppModal
      isVisible={isVisible}
      onClose={handleClose}
      title={i18n.t("feedbackTitle")}
      avoidKeyboard
      closeTestID="feedback-close"
    >
      <ScrollView
        style={styles.scroll}
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.subtitle}>{i18n.t("feedbackSubtitle")}</Text>

        <TextInput
          style={[styles.textInput, isFocused && styles.textInputFocused]}
          accessibilityLabel={i18n.t("feedbackTitle")}
          placeholder={i18n.t("feedbackPlaceholder")}
          placeholderTextColor={Colors.ink3}
          cursorColor={Colors.brand2}
          selectionColor={Colors.brand2}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          value={feedbackText}
          onChangeText={setFeedbackText}
          multiline
          numberOfLines={6}
          maxLength={MAX_LENGTH}
          textAlignVertical="top"
          editable={!isSubmitting}
        />
        {feedbackText.length >= COUNTER_FROM && (
          <Text style={styles.characterCount}>
            {feedbackText.length}/{MAX_LENGTH}
          </Text>
        )}
        {hasFailed && (
          <Text
            testID="feedback-error"
            accessibilityRole="alert"
            style={styles.error}
          >
            {i18n.t("feedbackErrorMessage")}
          </Text>
        )}

        <ActionRow
          testID="feedback-submit"
          tier="primary"
          label={isSubmitting ? i18n.t("submitting") : i18n.t("submit")}
          icon="paper-plane-outline"
          onPress={handleSubmit}
          disabled={isSubmitting || !feedbackText.trim()}
          showChevron={false}
          style={styles.submit}
        />
      </ScrollView>
    </AppModal>
  );
};

FeedbackForm.propTypes = {
  isVisible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  subtitle: {
    ...Type.subhead,
    color: Colors.ink2,
    marginBottom: 12,
  },
  textInput: {
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: scaled(17),
    color: Colors.ink,
    backgroundColor: Colors.surface,
    minHeight: scaled(132),
  },
  textInputFocused: {
    borderColor: Colors.brand2,
  },
  characterCount: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink3,
    textAlign: "right",
    marginTop: 4,
  },
  error: {
    ...Type.footnote,
    color: Colors.negativeText,
    marginTop: 8,
  },
  submit: {
    marginTop: 16,
    marginBottom: 0,
  },
});

export default FeedbackForm;
