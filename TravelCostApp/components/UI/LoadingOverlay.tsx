import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import React from "react";
import PropTypes from "prop-types";

import { Colors, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

/** Fills its place with a spinner and one line that says what is loading. */
const LoadingOverlay = (props) => {
  const { containerStyle, customText, noText, size = "large" } = props;
  const string =
    customText && customText?.length > 0
      ? customText
      : i18n.t("loadingYourTrip");
  return (
    <View style={[styles.container, containerStyle]}>
      <ActivityIndicator size={size} color={Colors.brand2} />
      {!noText && <Text style={styles.text}>{string}</Text>}
    </View>
  );
};

export default LoadingOverlay;

LoadingOverlay.propTypes = {
  containerStyle: PropTypes.object,
  customText: PropTypes.string,
  noText: PropTypes.bool,
  size: PropTypes.string,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    padding: 24,
    backgroundColor: Colors.canvas,
  },
  text: {
    ...Type.subhead,
    color: Colors.ink2,
    textAlign: "center",
  },
});
