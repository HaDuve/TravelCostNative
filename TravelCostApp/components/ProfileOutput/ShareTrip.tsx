import React, { useContext } from "react";
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";

import { cardStyle, Colors, Radius, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { TripContext } from "../../store/trip-context";
import safeLogError from "../../util/error";
import { controlWidthStyle, layoutFor } from "../../util/layout";
import { isRosterFull, needsPremiumToGrow } from "../../util/nomad-limit";
import { openPaywall } from "../../util/paywall";
import type { Traveller } from "../../util/traveler";
import { INVITE_APP_STORE_URL } from "../../util/trip-invite";
import ActionRow from "../UI/ActionRow";
import IconChip from "../UI/IconChip";
import ModalScreenHeader from "../UI/ModalScreenHeader";
import { sheetLeading } from "../../util/sheet-leading";

/** Opens the share sheet with an invite that the Join screen can read. */
async function onShare(tripid: string) {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  try {
    await Share.share({
      message: i18n.t("inviteMessage", {
        link: INVITE_APP_STORE_URL,
        code: tripid,
      }),
    });
  } catch (error) {
    safeLogError(error);
    Alert.alert(i18n.t("errorShareTripText"), i18n.t("error2"));
  }
}

/** Shares the invite, or opens the Premium page when the Trip is full. */
export async function inviteNomads(
  navigation: { navigate: (screen: string, params?: object) => void },
  tripid: string,
  travellers?: Traveller[] | null,
) {
  try {
    if (isRosterFull(travellers) && (await needsPremiumToGrow(tripid))) {
      openPaywall(navigation, "nomad_limit");
      return;
    }
  } catch {
    // Without an answer the invite goes out: joining checks again.
  }
  await onShare(tripid);
}

const ShareTripButton = ({ route, navigation }) => {
  const shareId = route.params?.tripId;
  const { travellers } = useContext(TripContext);
  const layout = layoutFor(useWindowDimensions());

  return (
    <View style={styles.container}>
      <ModalScreenHeader
        title={i18n.t("shareTripTitle")}
        leading={sheetLeading(navigation, route?.key, "close")}
        leadingTestID="share-trip-close"
        onLeadingPress={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{
          padding: layout.space(3),
          paddingBottom: layout.space(6),
        }}
      >
        <View style={[{ gap: layout.space(3) }, controlWidthStyle(layout)]}>
          <View style={styles.card}>
            <IconChip icon="people" size={48} />
            <Text style={styles.description}>
              {i18n.t("shareTripDescription")}
            </Text>
          </View>
          <ActionRow
            testID="share-trip-invite"
            tier="primary"
            label={i18n.t("shareTripSend")}
            icon="share-outline"
            showChevron={false}
            style={styles.action}
            onPress={() => void inviteNomads(navigation, shareId, travellers)}
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default ShareTripButton;

ShareTripButton.propTypes = {
  route: PropTypes.object.isRequired,
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  card: {
    ...cardStyle,
    borderRadius: Radius.xl,
    alignItems: "center",
    gap: 16,
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  description: {
    ...Type.callout,
    color: Colors.ink2,
    textAlign: "center",
  },
  action: {
    marginBottom: 0,
  },
});
