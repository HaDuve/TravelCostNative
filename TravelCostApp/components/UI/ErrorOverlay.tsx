import { StyleSheet, Text, View } from "react-native";
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import { Colors, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { ControlFrame } from "../layout/ContentFrame";
import ActionRow from "./ActionRow";

const MARK = scaled(64);

/** Fills its place when the content could not be loaded: what happened and one way on. */
const ErrorOverlay = ({ message, onConfirm }) => {
  const layout = useLayoutProfile();
  return (
    <View style={styles.container}>
      <View style={styles.mark}>
        <Ionicons
          name="alert-circle-outline"
          size={scaled(30)}
          color={Colors.negativeText}
        />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {i18n.t("anErrorOccurred")}
      </Text>
      <Text style={styles.text}>{message}</Text>
      <ControlFrame layout={layout}>
        <ActionRow
          tier="primary"
          label={i18n.t("okay")}
          onPress={onConfirm}
          showChevron={false}
        />
      </ControlFrame>
    </View>
  );
};

export default ErrorOverlay;
ErrorOverlay.propTypes = {
  message: PropTypes.string,
  onConfirm: PropTypes.func,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: Colors.canvas,
  },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    backgroundColor: Colors.negativeTint,
  },
  title: {
    ...Type.title3,
    textAlign: "center",
    marginBottom: 6,
  },
  text: {
    ...Type.subhead,
    color: Colors.ink2,
    textAlign: "center",
    marginBottom: 24,
  },
});
