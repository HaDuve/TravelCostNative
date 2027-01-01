import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Colors } from "../../constants/theme";

interface MiniSyncIndicatorProps {
  isVisible: boolean;
  size?: number;
}

/** A small spinner beside the date while Expenses sync. Keeps its place when idle. */
const MiniSyncIndicator: React.FC<MiniSyncIndicatorProps> = ({
  isVisible,
  size = 12,
}) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {isVisible && (
        <ActivityIndicator
          size="small"
          color={Colors.brand2}
          style={{ transform: [{ scale: size / 20 }] }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: "center",
    alignItems: "center",
  },
});

export default MiniSyncIndicator;
