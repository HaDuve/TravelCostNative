import React from "react";
import { StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";

import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";
import {
  ActionRowTokens,
  actionRowCardShell,
} from "../../styles/action-row-tokens";

export type SettingsMessage = { text: string; isError?: boolean };

type SettingsGroupProps = {
  title: string;
  /** Rows. Leave out a hidden row here instead of letting it render nothing. */
  children: React.ReactNode;
  /** What the last action in this group did, right below its rows. */
  message?: SettingsMessage | null;
  testID?: string;
};

/** Rows that belong together: a title, one card, hairlines between the rows. */
const SettingsGroup = ({
  title,
  children,
  message,
  testID,
}: SettingsGroupProps) => {
  const layout = useLayoutProfile();
  const rows = React.Children.toArray(children);

  return (
    <View testID={testID}>
      <Text
        accessibilityRole="header"
        style={[
          styles.title,
          {
            fontSize: layout.type(14),
            marginHorizontal: layout.space(3),
            marginBottom: layout.space(1),
          },
        ]}
      >
        {title}
      </Text>
      <View style={actionRowCardShell}>
        <View style={styles.rows}>
          {rows.map((row, index) => (
            <View key={(row as React.ReactElement).key ?? index}>
              {row}
              {index > 0 && (
                <View style={[styles.separator, { left: layout.space(3) }]} />
              )}
            </View>
          ))}
        </View>
      </View>
      {message ? (
        <Text
          accessibilityRole="alert"
          testID={testID ? `${testID}-message` : undefined}
          style={[
            styles.message,
            message.isError && styles.messageError,
            {
              fontSize: layout.type(14),
              marginHorizontal: layout.space(3),
              marginTop: layout.space(1),
            },
          ]}
        >
          {message.text}
        </Text>
      ) : null}
    </View>
  );
};

export default SettingsGroup;

SettingsGroup.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
  message: PropTypes.shape({
    text: PropTypes.string.isRequired,
    isError: PropTypes.bool,
  }),
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  title: {
    color: GlobalStyles.colors.gray700,
    fontWeight: "600",
  },
  rows: {
    // Clips a tinted row to the card without clipping the card's shadow.
    borderRadius: ActionRowTokens.borderRadius - ActionRowTokens.borderWidth,
    overflow: "hidden",
  },
  separator: {
    // On top of the row, so a tinted row above it leaves no white gap.
    position: "absolute",
    right: 0,
    top: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: GlobalStyles.colors.gray500,
  },
  message: {
    color: GlobalStyles.colors.textColor,
  },
  messageError: {
    color: GlobalStyles.colors.error500,
  },
});
