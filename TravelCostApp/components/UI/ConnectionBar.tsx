import { StyleSheet, Text } from "react-native";
import React, { useContext, useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";

import { Colors, scaled, Type } from "../../constants/theme";
import { NetworkContext } from "../../store/network-context";
import { i18n } from "../../i18n/i18n";

const ConnectionBar = () => {
  // show connection bar if listener detects change in internect connectivity

  const { isConnected } = useContext(NetworkContext);
  const [isOnline, setIsOnline] = useState(isConnected);
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    setIsOnline(isConnected);
  }, [isConnected]);

  useEffect(() => {
    if (!isOnline) {
      setShowBar(true);
    }
  }, [isOnline]);

  if (!showBar) return null;
  return (
    <Animated.View
      entering={FadeInDown.duration(300)}
      exiting={FadeOutDown.duration(300)}
      style={styles.container}
    >
      <Ionicons
        name="cloud-offline-outline"
        size={scaled(14)}
        color={Colors.warningText}
      />
      <Text style={styles.offlineText}>{i18n.t("noInternetConnection")}</Text>
    </Animated.View>
  );
};

export default ConnectionBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 12,
    backgroundColor: Colors.warningTint,
  },
  offlineText: {
    ...Type.captionStrong,
    color: Colors.warningText,
  },
});
