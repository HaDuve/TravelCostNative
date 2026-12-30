import React, { useContext } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AboutGroup from "../components/Settings/AboutGroup";
import AccountGroup from "../components/Settings/AccountGroup";
import DevContent from "../components/Settings/DevContent";
import ExchangeRateGroup from "../components/Settings/ExchangeRateGroup";
import PremiumGroup from "../components/Settings/PremiumGroup";
import SettingsToggles from "../components/Settings/SettingsToggles";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import { DEVELOPER_MODE } from "../confAppConstants";
import { GlobalStyles } from "../constants/styles";
import { i18n } from "../i18n/i18n";
import { useLayoutProfile } from "../store/layout-context";
import { TripContext } from "../store/trip-context";
import { MODAL_MAX_WIDTH } from "../util/modal-frame-layout";

const SettingsScreen = ({ navigation }) => {
  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();
  const { travellers } = useContext(TripContext);

  return (
    <View style={styles.screen}>
      <ModalScreenHeader
        title={i18n.t("settingsTitle")}
        leading="close"
        leadingTestID="settings-close"
        onLeadingPress={() => navigation.goBack()}
      />
      <ScrollView
        testID="settings-scroll"
        contentContainerStyle={[
          styles.content,
          {
            gap: layout.space(5),
            paddingHorizontal: layout.space(3),
            paddingTop: layout.space(2),
            paddingBottom: insets.bottom + layout.space(5),
          },
        ]}
      >
        <SettingsToggles multiTraveller={(travellers?.length ?? 0) > 1} />
        <ExchangeRateGroup />
        <PremiumGroup />
        <AccountGroup />
        <AboutGroup />
        {DEVELOPER_MODE && <DevContent navigation={navigation} />}
      </ScrollView>
    </View>
  );
};

export default SettingsScreen;

SettingsScreen.propTypes = {
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  content: {
    alignSelf: "center",
    maxWidth: MODAL_MAX_WIDTH,
    width: "100%",
  },
});
