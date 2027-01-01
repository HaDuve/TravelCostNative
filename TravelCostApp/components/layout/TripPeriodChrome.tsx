import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import PinnedHeaderFade, { pinnedHeaderStyle } from "./PinnedHeaderFade";
import SegmentedControl from "../UI/SegmentedControl";
import { Colors, Radius, scaled, Type } from "../../constants/theme";
import { useLayoutProfile } from "../../store/layout-context";
import { tripPeriodLayoutTokens } from "../../styles/trip-period-layout-tokens";

type PeriodItem = {
  label: string;
  value: string;
};

export type TripPeriodChromeProps = {
  /** Name of the Active trip: the title of the screen. */
  tripLabel: string;
  /** Small line above the title: the date. */
  metaLabel?: string;
  /** After the date: the connection. A warning when there is none. */
  statusLabel?: string;
  statusTone?: "neutral" | "warning";
  syncSlot?: React.ReactNode;
  /** One round button right of the title. */
  headerAction?: React.ReactNode;
  periodValue: string;
  periodItems: PeriodItem[];
  onPeriodValueChange: (value: string) => void;
  /**
   * Called with the distance of the period switch from the top of the
   * header, for what stands beside the header and lines up with the switch.
   */
  onPeriodRowLayout?: (top: number) => void;
};

/**
 * Header of Expenses and Overview: which budget, which day, and the switch
 * between today, week, month, year and total.
 */
function TripPeriodChrome({
  tripLabel,
  metaLabel,
  statusLabel,
  statusTone = "neutral",
  syncSlot,
  headerAction,
  periodValue,
  periodItems,
  onPeriodValueChange,
  onPeriodRowLayout,
}: TripPeriodChromeProps) {
  const layout = useLayoutProfile();
  const tokens = tripPeriodLayoutTokens(layout);

  const periodSwitch = (
    <SegmentedControl
      testID="period-switch"
      variant="brand"
      // "Aujourd'hui" needs more room than "Mois".
      width="content"
      options={periodItems.map((item) => ({
        value: item.value,
        label: item.label,
        testID: `period-switch-${item.value}`,
      }))}
      value={periodValue}
      onChange={onPeriodValueChange}
    />
  );

  return (
    <View style={[styles.container, tokens.container]}>
      <View testID="period-date-header" style={tokens.periodDateHeader}>
        <View style={styles.metaRow}>
          {!!metaLabel && (
            <Text
              style={styles.meta}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {metaLabel}
            </Text>
          )}
          {!!statusLabel && (
            <View
              testID="period-status"
              style={[
                styles.status,
                statusTone === "warning" && styles.statusWarning,
              ]}
            >
              {statusTone === "warning" && (
                <Ionicons
                  name="cloud-offline-outline"
                  size={scaled(12)}
                  color={Colors.warningText}
                />
              )}
              <Text
                style={[
                  styles.statusText,
                  statusTone === "warning" && styles.statusTextWarning,
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
              >
                {statusLabel}
              </Text>
            </View>
          )}
          {syncSlot}
        </View>
      </View>

      <View style={tokens.titleRow}>
        <Text
          testID="period-trip-title"
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          maxFontSizeMultiplier={1.3}
          style={[styles.title, { fontSize: tokens.titleFontSize }]}
        >
          {tripLabel}
        </Text>
        {tokens.isCompact && (
          <View style={styles.compactSwitch}>{periodSwitch}</View>
        )}
        {headerAction}
      </View>

      {!tokens.isCompact && (
        <View
          testID="period-header-row"
          style={tokens.periodHeaderRow}
          onLayout={
            onPeriodRowLayout &&
            ((event) => onPeriodRowLayout(event.nativeEvent.layout.y))
          }
        >
          {periodSwitch}
        </View>
      )}
      <PinnedHeaderFade testID="period-header-fade" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...pinnedHeaderStyle,
    width: "100%",
    backgroundColor: Colors.canvas,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  meta: {
    ...Type.footnote,
    color: Colors.ink2,
    flexShrink: 1,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  statusWarning: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: Radius.pill,
    backgroundColor: Colors.warningTint,
  },
  statusText: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink3,
  },
  statusTextWarning: {
    ...Type.captionStrong,
    color: Colors.warningText,
  },
  title: {
    ...Type.title1,
    lineHeight: undefined,
    flex: 1,
  },
  compactSwitch: {
    width: 360,
    maxWidth: "55%",
  },
});

TripPeriodChrome.propTypes = {
  tripLabel: PropTypes.string.isRequired,
  metaLabel: PropTypes.string,
  statusLabel: PropTypes.string,
  statusTone: PropTypes.oneOf(["neutral", "warning"]),
  syncSlot: PropTypes.node,
  headerAction: PropTypes.node,
  periodValue: PropTypes.string.isRequired,
  periodItems: PropTypes.array.isRequired,
  onPeriodValueChange: PropTypes.func.isRequired,
  onPeriodRowLayout: PropTypes.func,
};

export default TripPeriodChrome;
