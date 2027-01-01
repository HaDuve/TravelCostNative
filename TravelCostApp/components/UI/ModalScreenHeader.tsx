import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Colors,
  Pressed,
  scaled,
  Type,
  withAlpha,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { layoutFor } from "../../util/layout";

const TOUCH_TARGET = 48;
const WELL = scaled(36);
const FADE_HEIGHT = 10;

export type ModalScreenHeaderProps = {
  title: string;
  /** Lines before the title is cut off, for a title that is a sentence. */
  titleLines?: number;
  /** A quieter line below the title: the sum or the period of what is shown. */
  subtitle?: string;
  /** X leaves the flow, the chevron goes back one step inside it. */
  leading: "close" | "back";
  onLeadingPress: () => void;
  leadingTestID?: string;
  /** One icon or text button, at least 48 wide so the title stays centered. */
  trailing?: React.ReactNode;
  /**
   * The ground of the screen. What scrolls away under the header fades into
   * it instead of ending at a hard edge. `null` on a ground that is no plain
   * color, like Premium's.
   */
  fadeColor?: string | null;
  testID?: string;
};

/** Header of a full-screen modal: way out on the left, title, one action. */
const ModalScreenHeader = ({
  title,
  titleLines = 1,
  subtitle,
  leading,
  onLeadingPress,
  leadingTestID,
  trailing,
  fadeColor = Colors.canvas,
  testID,
}: ModalScreenHeaderProps) => {
  const layout = layoutFor(useWindowDimensions());
  const insets = useSafeAreaInsets();

  return (
    <View
      testID={testID}
      style={[
        styles.header,
        {
          paddingTop: Math.max(insets.top, layout.space(2)),
          paddingBottom: layout.space(1),
          paddingHorizontal: layout.space(2),
          gap: layout.space(1),
        },
      ]}
    >
      <Pressable
        testID={leadingTestID}
        accessibilityRole="button"
        accessibilityLabel={i18n.t(leading)}
        hitSlop={8}
        style={({ pressed }) => [styles.button, pressed && Pressed.dim]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onLeadingPress();
        }}
      >
        <View style={styles.well}>
          <Ionicons
            name={leading === "close" ? "close" : "chevron-back"}
            size={scaled(20)}
            color={Colors.ink}
          />
        </View>
      </Pressable>
      <View style={styles.titles}>
        <Text
          accessibilityRole="header"
          style={styles.title}
          numberOfLines={subtitle ? 1 : titleLines}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            testID="modal-screen-header-subtitle"
            style={styles.subtitle}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ?? <View style={styles.button} />}
      {fadeColor ? (
        <LinearGradient
          testID="modal-screen-header-fade"
          pointerEvents="none"
          colors={[fadeColor, withAlpha(fadeColor, 0)]}
          style={styles.fade}
        />
      ) : null}
    </View>
  );
};

export default ModalScreenHeader;

ModalScreenHeader.propTypes = {
  title: PropTypes.string.isRequired,
  titleLines: PropTypes.number,
  subtitle: PropTypes.string,
  leading: PropTypes.oneOf(["close", "back"]).isRequired,
  onLeadingPress: PropTypes.func.isRequired,
  leadingTestID: PropTypes.string,
  trailing: PropTypes.node,
  fadeColor: PropTypes.string,
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    // above the content that follows, so the fade lies over it
    zIndex: 1,
  },
  // Hangs below the header by its own height. In points, not `top: "100%"`:
  // iOS measures a percentage inside the header's padding, which put the
  // fade over the title's second line and the lower edge of the button.
  fade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -FADE_HEIGHT,
    height: FADE_HEIGHT,
  },
  button: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  // The way out is a round button of its own, as on an iOS sheet.
  well: {
    width: WELL,
    height: WELL,
    borderRadius: WELL / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
  },
  titles: {
    flex: 1,
  },
  title: {
    ...Type.headline,
    textAlign: "center",
  },
  subtitle: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink2,
    textAlign: "center",
  },
});
