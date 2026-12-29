import * as StoreReview from "expo-store-review";
import React from "react";
import { Linking, Platform, StyleSheet, Text } from "react-native";

import { i18n } from "../i18n/i18n";

import PropTypes from "prop-types";
import ActionRowStack from "../components/UI/ActionRowStack";
import AppModal from "../components/UI/AppModal";
import { GlobalStyles } from "../constants/styles";
import { secureStoreSetObject } from "../store/secure-storage";
import { dynamicScale } from "../util/scalingUtil";

export const APP_STORE_URL = `https://apps.apple.com/de/app/budget-for-nomads/id6446042796?l=${i18n.locale}`;
export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.budgetfornomad.app";
export const neverAskAgain = async () => {
  await secureStoreSetObject("neverAskAgain", true);
};

const RatingModal = ({ isModalVisible, setIsModalVisible }) => {
  const handleRate = async () => {
    if (await StoreReview.isAvailableAsync()) {
      // Request the in-app review
      await StoreReview.requestReview();
    } else {
      // Fallback to opening the app store
      const url = Platform.OS === "android" ? PLAY_STORE_URL : APP_STORE_URL;
      Linking.openURL(url);
    }
    await neverAskAgain();
    setIsModalVisible(false);
  };

  const handleClose = async () => {
    await secureStoreSetObject("remindLater", Date.now());
    setIsModalVisible(false);
  };

  const handleNeverAskAgain = async () => {
    await neverAskAgain();
    setIsModalVisible(false);
  };

  return (
    <AppModal
      isVisible={isModalVisible}
      onClose={handleClose}
      title={i18n.t("rateModalTitle")}
      closeTestID="rating-modal-later"
    >
      <Text style={styles.text}>{i18n.t("rateModalSubTitle")}</Text>
      <ActionRowStack
        showChevron={false}
        actions={[
          {
            testID: "rating-modal-rate",
            tier: "primary",
            label: i18n.t("rateModalButton"),
            icon: "star-outline",
            onPress: handleRate,
          },
          {
            testID: "rating-modal-never",
            tier: "secondary",
            label: i18n.t("never"),
            icon: "notifications-off-outline",
            onPress: handleNeverAskAgain,
          },
        ]}
      />
    </AppModal>
  );
};

export default RatingModal;

RatingModal.propTypes = {
  isModalVisible: PropTypes.bool.isRequired,
  setIsModalVisible: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  text: {
    fontSize: dynamicScale(16, false, 0.5),
    color: GlobalStyles.colors.textColor,
    marginBottom: dynamicScale(16, true),
  },
});
