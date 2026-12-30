import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import {
  ActionRowTokens,
  actionRowCardShell,
} from "../../styles/action-row-tokens";
import AirmailEdge from "./AirmailEdge";
import Signature from "./Signature";

const HANNES_PHOTO = require("../../assets/hannes-premium.jpg");

const PARAGRAPH_KEYS = [
  "aboutMeWho",
  "aboutMeWhy",
  "aboutMeLove",
  "aboutMeBye",
] as const;

/** A short airmail letter from Hannes: photo, a few lines, signature. */
const LetterCard = () => {
  const layout = useLayoutProfile();
  const photoSize = layout.type(104);

  return (
    <View style={actionRowCardShell}>
      <View style={styles.paper}>
        <AirmailEdge />
        <View style={{ gap: layout.space(2), padding: layout.space(4) }}>
          <View style={[styles.hello, { gap: layout.space(3) }]}>
            <Image
              source={HANNES_PHOTO}
              accessibilityIgnoresInvertColors
              accessible
              accessibilityRole="image"
              accessibilityLabel={i18n.t("aboutMePhoto")}
              style={[
                styles.photo,
                {
                  width: photoSize,
                  height: photoSize,
                  borderRadius: photoSize / 2,
                },
              ]}
            />
            <Text
              accessibilityRole="header"
              style={[styles.greeting, { fontSize: layout.type(26) }]}
            >
              {i18n.t("aboutMeGreeting")}
            </Text>
          </View>
          {PARAGRAPH_KEYS.map((key) => (
            <Text
              key={key}
              style={[
                styles.text,
                { fontSize: layout.type(16), lineHeight: layout.type(23) },
              ]}
            >
              {i18n.t(key)}
            </Text>
          ))}
          <View style={styles.signature}>
            <Signature height={layout.type(38)} />
          </View>
        </View>
        <AirmailEdge />
      </View>
    </View>
  );
};

export default LetterCard;

const styles = StyleSheet.create({
  paper: {
    // Clips the striped edges to the card without clipping the card's shadow.
    borderRadius: ActionRowTokens.borderRadius - ActionRowTokens.borderWidth,
    overflow: "hidden",
  },
  hello: {
    alignItems: "center",
    flexDirection: "row",
  },
  photo: {
    borderColor: GlobalStyles.colors.primary200,
    borderWidth: 3,
  },
  greeting: {
    color: GlobalStyles.colors.primary800,
    flex: 1,
    fontWeight: "800",
  },
  text: {
    color: GlobalStyles.colors.textColor,
  },
  signature: {
    alignItems: "flex-end",
  },
});
