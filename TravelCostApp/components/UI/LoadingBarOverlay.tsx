import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import React from "react";
import PropTypes from "prop-types";

import { Colors, Type } from "../../constants/theme";
import MeterBar from "../charts/MeterBar";
import LoadingOverlay from "./LoadingOverlay";

const BAR_WIDTH = 200;

/** A spinner with a bar for work that knows how far it is. */
const LoadingBarOverlay = (props) => {
  const {
    containerStyle,
    progressAt,
    progressMax,
    customText,
    noText,
    barWidth = BAR_WIDTH,
  } = props;
  let { progress, size } = props;
  const renderedText = customText ?? "Uploading your Expenses ... "; //i18n.t("uploadingExpenses");
  if (!size) size = "large";

  // if progress is smaller than 0
  if (!progress || isNaN(Number(progress)))
    return (
      <LoadingOverlay
        size={size}
        containerStyle={containerStyle}
        customText={customText}
        noText={noText}
      />
    );
  if (progress < 0) {
    progress = 0;
  }
  // if progress is bigger than 1
  if (progress > 1) {
    progress = 1;
  }
  const progressMaxGiven = progressMax && !isNaN(Number(progressMax));
  const progressAtGiven = progressAt && !isNaN(Number(progressAt));
  const progressMaxIsBiggerThanProgressAt =
    progressMaxGiven && progressAtGiven && progressMax > progressAt;
  const validProgress = progressMaxIsBiggerThanProgressAt;
  return (
    <View style={[styles.container, containerStyle]}>
      <ActivityIndicator size={size} color={Colors.brand2} />
      {!noText && <Text style={styles.text}>{renderedText}</Text>}
      <View style={[styles.bar, { width: barWidth }]}>
        <MeterBar progress={progress} color={Colors.brand2} />
      </View>
      {validProgress && (
        <Text style={styles.count}>
          {progressAt}/{progressMax}
        </Text>
      )}
    </View>
  );
};

export default LoadingBarOverlay;

LoadingBarOverlay.propTypes = {
  containerStyle: PropTypes.object,
  progress: PropTypes.number,
  progressAt: PropTypes.number,
  progressMax: PropTypes.number,
  customText: PropTypes.string,
  noText: PropTypes.bool,
  size: PropTypes.string,
  barWidth: PropTypes.number,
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
  bar: {
    flexDirection: "row",
    maxWidth: "100%",
  },
  count: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink3,
  },
});
