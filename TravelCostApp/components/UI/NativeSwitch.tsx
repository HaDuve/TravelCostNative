import React from "react";
import { Platform, Switch } from "react-native";
import type { SwitchProps } from "react-native";

import { GlobalStyles } from "../../constants/styles";

/** What iOS 26 draws, on iPhone, iPad and Mac. */
const WIDE_SWITCH = { width: 63, height: 28 };

/**
 * The system switch in the app's colors.
 *
 * Since iOS 26 it is wider and flatter than the 51 x 31 that React Native 0.79
 * reserves for it, so it stuck out to the right and its grey background showed
 * below it. Remove the size once React Native measures the switch itself.
 */
const NativeSwitch = ({ style, ...props }: SwitchProps) => {
  const isWide =
    Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26;

  return (
    <Switch
      {...props}
      trackColor={{
        false: GlobalStyles.colors.gray600,
        true: GlobalStyles.colors.primary500,
      }}
      // iOS 26 colors the whole track itself. Before, "off" needs this.
      ios_backgroundColor={isWide ? undefined : GlobalStyles.colors.gray600}
      style={[isWide && WIDE_SWITCH, style]}
    />
  );
};

export default NativeSwitch;
