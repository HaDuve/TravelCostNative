import * as React from "react";
import { StyleSheet, Text, View } from "react-native";

import PinnedHeaderFade, { pinnedHeaderStyle } from "./PinnedHeaderFade";
import { Colors, Type } from "../../constants/theme";
import { useLayoutProfile } from "../../store/layout-context";
import { tripPeriodLayoutTokens } from "../../styles/trip-period-layout-tokens";

export type TabScreenHeaderProps = {
  /** What the tab shows. */
  title: string;
  /** Small line above the title, for example the name of the Active trip. */
  metaLabel?: string;
  /** After the small line: the sync mark. */
  metaSlot?: React.ReactNode;
  /** Round buttons right of the title. */
  trailing?: React.ReactNode;
  testID?: string;
  titleTestID?: string;
};

/**
 * Header of a tab without a period switch. It has the measures of the header
 * of Expenses and Overview, so the title stays where it is from tab to tab.
 */
function TabScreenHeader({
  title,
  metaLabel,
  metaSlot,
  trailing,
  testID,
  titleTestID,
}: TabScreenHeaderProps) {
  const layout = useLayoutProfile();
  const tokens = tripPeriodLayoutTokens(layout);

  return (
    <View testID={testID} style={[styles.container, tokens.container]}>
      <View style={[tokens.periodDateHeader, styles.metaRow]}>
        {!!metaLabel && (
          <Text
            style={styles.meta}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {metaLabel}
          </Text>
        )}
        {metaSlot}
      </View>
      <View style={tokens.titleRow}>
        <Text
          testID={titleTestID}
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          maxFontSizeMultiplier={1.3}
          style={[styles.title, { fontSize: tokens.titleFontSize }]}
        >
          {title}
        </Text>
        {trailing}
      </View>
      <PinnedHeaderFade testID={testID ? `${testID}-fade` : undefined} />
    </View>
  );
}

export default TabScreenHeader;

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
  title: {
    ...Type.title1,
    lineHeight: undefined,
    flex: 1,
  },
});
