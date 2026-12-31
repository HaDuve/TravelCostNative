import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { cardStyle, Colors, Radius, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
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
  const photoSize = scaled(96);

  return (
    <View style={cardStyle}>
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
            <Text accessibilityRole="header" style={styles.greeting}>
              {i18n.t("aboutMeGreeting")}
            </Text>
          </View>
          {PARAGRAPH_KEYS.map((key) => (
            <Text key={key} style={styles.text}>
              {i18n.t(key)}
            </Text>
          ))}
          <View style={styles.signature}>
            <Signature height={scaled(38)} />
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
    borderRadius: Radius.lg,
    overflow: "hidden",
  },
  hello: {
    alignItems: "center",
    flexDirection: "row",
  },
  photo: {
    borderColor: Colors.tint2,
    borderWidth: 3,
  },
  greeting: {
    ...Type.title2,
    color: Colors.brand,
    flex: 1,
  },
  // a letter: more room between the lines than a row of a list has
  text: {
    ...Type.callout,
    lineHeight: scaled(24),
  },
  signature: {
    alignItems: "flex-end",
  },
});
