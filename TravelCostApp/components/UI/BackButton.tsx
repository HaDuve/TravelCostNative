import React from "react";
import { Platform, StyleSheet } from "react-native";
import { useNavigation } from "@react-navigation/native";
import PropTypes from "prop-types";
import * as Haptics from "expo-haptics";

import { i18n } from "../../i18n/i18n";
import RoundIconButton from "./RoundIconButton";

/** Goes back one screen. For screens without a ModalScreenHeader. */
const BackButton = ({ style }) => {
  const navigation = useNavigation();
  if (Platform.OS === "android") {
    return <></>;
  }
  return (
    <RoundIconButton
      icon="chevron-back"
      size={36}
      accessibilityLabel={i18n.t("back")}
      style={[styles.button, style]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.goBack();
      }}
    />
  );
};

export default BackButton;

BackButton.propTypes = {
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
};

const styles = StyleSheet.create({
  button: {
    alignSelf: "flex-start",
  },
});
