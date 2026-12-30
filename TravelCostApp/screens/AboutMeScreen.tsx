import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import LetterCard from "../components/AboutMe/LetterCard";
import TipJar from "../components/AboutMe/TipJar";
import BackgroundGradient from "../components/UI/BackgroundGradient";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import { GlobalStyles } from "../constants/styles";
import { i18n } from "../i18n/i18n";
import { useLayoutProfile } from "../store/layout-context";
import { MODAL_MAX_WIDTH } from "../util/modal-frame-layout";

/** Who makes the app, and a way to say thanks with a tip. */
const AboutMeScreen = ({ navigation }) => {
  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();

  return (
    <BackgroundGradient
      colors={GlobalStyles.gradientColors}
      style={styles.screen}
    >
      <ModalScreenHeader
        title={i18n.t("aboutMeTitle")}
        leading="back"
        leadingTestID="about-me-back"
        onLeadingPress={() => navigation.goBack()}
      />
      <ScrollView
        testID="about-me-scroll"
        contentContainerStyle={[
          styles.content,
          {
            gap: layout.space(4),
            paddingHorizontal: layout.space(3),
            paddingTop: layout.space(2),
            paddingBottom: insets.bottom + layout.space(5),
          },
        ]}
      >
        <LetterCard />
        <TipJar />
      </ScrollView>
    </BackgroundGradient>
  );
};

export default AboutMeScreen;

AboutMeScreen.propTypes = {
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    alignSelf: "center",
    maxWidth: MODAL_MAX_WIDTH,
    width: "100%",
  },
});
