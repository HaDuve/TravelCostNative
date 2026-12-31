import React from "react";
import { StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";

import ActionRow from "./ActionRow";
import ActionRowStack from "./ActionRowStack";
import { Colors, Radius, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

type NamingBannerProps = {
  onNameIt: () => void;
  onLater: () => void;
};

/** Asks for a name for the first budget, which starts without one. */
function NamingBanner({ onNameIt, onLater }: NamingBannerProps) {
  return (
    <View testID="naming-banner" style={styles.container}>
      <Text style={styles.message}>{i18n.t("namingBannerText")}</Text>
      <ActionRowStack
        showChevron={false}
        actions={[
          {
            testID: "naming-banner-name-it",
            tier: "primary",
            label: i18n.t("namingBannerNameIt"),
            icon: "create-outline",
            onPress: onNameIt,
          },
          {
            testID: "naming-banner-later",
            tier: "secondary",
            label: i18n.t("later"),
            onPress: onLater,
          },
        ]}
      />
    </View>
  );
}

export default NamingBanner;

NamingBanner.propTypes = {
  onNameIt: PropTypes.func.isRequired,
  onLater: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: Radius.lg,
    backgroundColor: Colors.tint,
  },
  message: {
    ...Type.subhead,
    textAlign: "center",
    marginBottom: 12,
  },
});
