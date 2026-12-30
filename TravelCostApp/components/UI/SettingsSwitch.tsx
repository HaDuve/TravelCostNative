import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import React from "react";
import PropTypes from "prop-types";
import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";

type SettingsSwitchProps = {
  label: string;
  /** One short line below the label: what the switch changes. */
  hint?: string;
  state: boolean;
  toggleState: () => void;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  testID?: string;
};

/** A row with a switch. The whole row is the switch, for touch and VoiceOver. */
const SettingsSwitch = ({
  label,
  hint,
  state,
  toggleState,
  style,
  labelStyle,
  testID,
}: SettingsSwitchProps) => {
  const layout = useLayoutProfile();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: state }}
      onPress={toggleState}
      style={[styles.container, { gap: layout.space(2) }, style]}
    >
      <View style={styles.texts}>
        <Text style={[styles.label, { fontSize: layout.type(16) }, labelStyle]}>
          {label}
        </Text>
        {hint ? (
          <Text style={[styles.hint, { fontSize: layout.type(13) }]}>
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch
        accessible={false}
        importantForAccessibility="no"
        trackColor={{
          false: GlobalStyles.colors.gray600,
          true: GlobalStyles.colors.primary500,
        }}
        ios_backgroundColor={GlobalStyles.colors.gray600}
        onValueChange={toggleState}
        value={state}
      />
    </Pressable>
  );
};
export default SettingsSwitch;

SettingsSwitch.propTypes = {
  label: PropTypes.string.isRequired,
  hint: PropTypes.string,
  state: PropTypes.bool.isRequired,
  toggleState: PropTypes.func.isRequired,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  labelStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: GlobalStyles.colors.textColor,
  },
  hint: {
    color: GlobalStyles.colors.gray700,
  },
});
