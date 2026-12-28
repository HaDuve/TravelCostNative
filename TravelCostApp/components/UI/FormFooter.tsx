import React from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import PropTypes from "prop-types";
import { ActivityIndicator } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlobalStyles } from "../../constants/styles";
import { layoutFor } from "../../util/layout";
import ActionRow, { type ActionRowProps } from "./ActionRow";

export type FormFooterProps = {
  label: string;
  icon?: ActionRowProps["icon"];
  onPress: () => void;
  /** The action is running: spinner on the button, further taps ignored. */
  isBusy?: boolean;
  disabled?: boolean;
  /** What went wrong and what to do, shown right above the button. */
  error?: string | null;
  actionTestID?: string;
  errorTestID?: string;
  busyTestID?: string;
};

/** Sticky footer of a form: the one commit, its progress and its error. */
const FormFooter = ({
  label,
  icon = "checkmark-circle-outline",
  onPress,
  isBusy = false,
  disabled = false,
  error,
  actionTestID,
  errorTestID,
  busyTestID,
}: FormFooterProps) => {
  const layout = layoutFor(useWindowDimensions());
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.footer,
        {
          paddingHorizontal: layout.space(2),
          paddingTop: layout.space(1),
          paddingBottom: Math.max(insets.bottom, layout.space(2)),
        },
      ]}
    >
      {error ? (
        <Text
          testID={errorTestID}
          accessibilityRole="alert"
          style={[
            styles.error,
            { fontSize: layout.type(15), marginBottom: layout.space(1) },
          ]}
        >
          {error}
        </Text>
      ) : null}
      <View>
        <ActionRow
          testID={actionTestID}
          tier="primary"
          label={label}
          icon={icon}
          showChevron={false}
          disabled={disabled || isBusy}
          style={styles.action}
          onPress={onPress}
        />
        {isBusy ? (
          <ActivityIndicator
            testID={busyTestID}
            size="small"
            color={GlobalStyles.colors.primary700}
            style={styles.busy}
          />
        ) : null}
      </View>
    </View>
  );
};

export default FormFooter;

FormFooter.propTypes = {
  label: PropTypes.string.isRequired,
  icon: PropTypes.string,
  onPress: PropTypes.func.isRequired,
  isBusy: PropTypes.bool,
  disabled: PropTypes.bool,
  error: PropTypes.string,
  actionTestID: PropTypes.string,
  errorTestID: PropTypes.string,
  busyTestID: PropTypes.string,
};

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: GlobalStyles.colors.gray500,
  },
  action: {
    marginBottom: 0,
  },
  error: {
    color: GlobalStyles.colors.error500,
    textAlign: "center",
  },
  busy: {
    position: "absolute",
    right: 16,
    top: 0,
    bottom: 0,
  },
});
