import React, { useCallback, useContext, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import EmptyState from "../components/UI/EmptyState";
import LoadingOverlay from "../components/UI/LoadingOverlay";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import {
  cardStyle,
  Colors,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../constants/theme";
import { i18n } from "../i18n/i18n";
import { useLayoutProfile } from "../store/layout-context";
import { getMMKVString, MMKV_KEYS, setMMKVString } from "../store/mmkv";
import { NetworkContext } from "../store/network-context";
import safeLogError from "../util/error";
import { fetchChangelog } from "../util/http";
import { ChangelogItem, parseChangelog } from "../util/parseChangelog";
import { VersionCheckResponse, versionCheck } from "../util/version";

/** A column of text reads best up to about this width. */
const READING_WIDTH = 640;

const SECTION_NEWEST = "__Newest Changes:";
const SECTION_OTHER = "__Other Changes:";

/** "1.3.007!" is shown as "1.3.007": the mark is for the updater. */
function shownVersion(versionString: string) {
  return versionString.replace(/!$/, "");
}

/** The parser hands out lines that start with their own bullet. */
function shownChange(change: string) {
  return change.replace(/^\s*•\s*/, "").replace(/\n\s+/g, " ");
}

function VersionCard({
  item,
  isNewest,
}: {
  item: ChangelogItem;
  isNewest: boolean;
}) {
  return (
    <View testID={`changelog-version-${item.versionString}`}>
      <View style={styles.versionRow}>
        <Text style={styles.version}>
          {i18n.t("changelogVersion", {
            version: shownVersion(item.versionString),
          })}
        </Text>
        {isNewest && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>{i18n.t("changelogNew")}</Text>
          </View>
        )}
      </View>
      <View style={styles.card}>
        {item.changes.map((change, index) => (
          <View key={index} style={styles.change}>
            <View
              style={[styles.bullet, !isNewest && styles.bulletEarlier]}
            />
            <Text style={[styles.changeText, !isNewest && styles.earlierText]}>
              {shownChange(change)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

VersionCard.propTypes = {
  item: PropTypes.object.isRequired,
  isNewest: PropTypes.bool.isRequired,
};

const ChangelogScreen = ({ navigation }) => {
  const { strongConnection } = useContext(NetworkContext);
  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();
  const [isFetching, setIsFetching] = useState(true);
  const [changelogText, setChangelogText] = useState("");
  const [showOldChanges, setShowOldChanges] = useState(false);

  const canBeFormattedIndex = changelogText.indexOf(SECTION_NEWEST);

  let formattedTextNew = "";
  let formattedTextOld = "";
  if (canBeFormattedIndex !== -1) {
    const endOfNewIndex = changelogText.indexOf(SECTION_OTHER);
    formattedTextNew = changelogText.slice(
      canBeFormattedIndex + 2,
      endOfNewIndex,
    );
    formattedTextOld = changelogText.slice(endOfNewIndex + 2);
  } else {
    formattedTextOld = changelogText;
  }
  const parsedNewChanges = parseChangelog(formattedTextNew);
  const parsedOldChanges = parseChangelog(formattedTextOld);
  // A changelog without its two parts is all history: show it right away.
  const hasNewest = parsedNewChanges.length > 0;
  const showsEarlier = showOldChanges || !hasNewest;

  const setStoredChangelog = useCallback(() => {
    const fallBackChangelog = getMMKVString(MMKV_KEYS.CHANGELOG_TXT);
    if (fallBackChangelog) {
      setChangelogText(fallBackChangelog);
    }
    setIsFetching(false);
  }, []);

  useEffect(() => {
    async function setNewChangelog() {
      try {
        const newChangelogText = await fetchChangelog();
        setMMKVString(MMKV_KEYS.CHANGELOG_TXT, newChangelogText);
        setChangelogText(newChangelogText);
        const versionCheckResponse: VersionCheckResponse = await versionCheck();
        if (versionCheckResponse) {
          setMMKVString(
            MMKV_KEYS.CURRENT_VERSION,
            versionCheckResponse.currentVersion,
          );
        }
        setIsFetching(false);
      } catch (error) {
        safeLogError(error);
        setStoredChangelog();
      }
    }
    setStoredChangelog();
    if (strongConnection && (!changelogText || changelogText.length < 1)) {
      setNewChangelog();
      return;
    }
  }, [changelogText, strongConnection, navigation, setStoredChangelog]);

  const header = (
    <ModalScreenHeader
      title={i18n.t("whatsNewTitle")}
      leading="close"
      leadingTestID="changelog-close"
      onLeadingPress={() => navigation.goBack()}
    />
  );

  if (isFetching) {
    return (
      <View style={styles.screen}>
        {header}
        <LoadingOverlay customText={i18n.t("loadingChangelog")} />
      </View>
    );
  }

  const isEmpty = !hasNewest && parsedOldChanges.length === 0;

  return (
    <View style={styles.screen}>
      {header}
      {isEmpty ? (
        <EmptyState
          testID="changelog-empty"
          icon="sparkles-outline"
          title={i18n.t("changelogEmptyTitle")}
          text={i18n.t("changelogEmptyText")}
          style={styles.empty}
        />
      ) : (
        <ScrollView
          testID="changelog-scroll"
          showsVerticalScrollIndicator={false}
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
          {parsedNewChanges.map((item) => (
            <VersionCard key={item.versionString} item={item} isNewest />
          ))}
          {parsedOldChanges.length > 0 && hasNewest && (
            <Pressable
              testID="changelog-section-other-changes"
              accessibilityRole="button"
              accessibilityState={{ expanded: showsEarlier }}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowOldChanges(!showOldChanges);
              }}
              style={({ pressed }) => [
                styles.earlierToggle,
                pressed && Pressed.dim,
              ]}
            >
              <Text style={styles.earlierToggleText}>
                {i18n.t("changelogEarlier")}
              </Text>
              <Ionicons
                name={showsEarlier ? "chevron-up" : "chevron-down"}
                size={scaled(18)}
                color={Colors.ink3}
              />
            </Pressable>
          )}
          {showsEarlier &&
            parsedOldChanges.map((item) => (
              <VersionCard
                key={item.versionString}
                item={item}
                isNewest={false}
              />
            ))}
        </ScrollView>
      )}
    </View>
  );
};

export default ChangelogScreen;

ChangelogScreen.propTypes = {
  navigation: PropTypes.object,
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  content: {
    width: "100%",
    maxWidth: READING_WIDTH,
    alignSelf: "center",
  },
  empty: {
    flex: 1,
    justifyContent: "center",
  },
  versionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
    marginHorizontal: 4,
  },
  version: {
    ...Type.footnoteStrong,
    ...Type.numeric,
    color: Colors.ink2,
  },
  newBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.tint,
  },
  newBadgeText: {
    ...Type.captionStrong,
    color: Colors.brand,
  },
  card: {
    ...cardStyle,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  change: {
    flexDirection: "row",
    gap: 12,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    // centered on the first line of the text
    marginTop: (Type.callout.lineHeight - 6) / 2,
    backgroundColor: Colors.brand2,
  },
  bulletEarlier: {
    marginTop: (Type.subhead.lineHeight - 6) / 2,
    backgroundColor: Colors.ink4,
  },
  changeText: {
    ...Type.callout,
    flex: 1,
  },
  earlierText: {
    ...Type.subhead,
    color: Colors.ink2,
  },
  earlierToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: 4,
  },
  earlierToggleText: {
    ...Type.headline,
  },
});
