import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  useWindowDimensions,
} from "react-native";
import PropTypes from "prop-types";

import { Colors, Type } from "../../constants/theme";
import { layoutFor } from "../../util/layout";
import { ControlFrame } from "../layout/ContentFrame";
import ActionRow, { type ActionRowProps } from "./ActionRow";
import ModalFooter from "./ModalFooter";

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

  return (
    <ModalFooter>
      {error ? (
        <Text
          testID={errorTestID}
          accessibilityRole="alert"
          style={[styles.error, { marginBottom: layout.space(2) }]}
        >
          {error}
        </Text>
      ) : null}
      {/* a button as wide as an iPad is hard to read as one */}
      <ControlFrame layout={layout} testID="form-footer-frame">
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
            color={Colors.onBrand}
            style={styles.busy}
          />
        ) : null}
      </ControlFrame>
    </ModalFooter>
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
  action: {
    marginBottom: 0,
  },
  error: {
    ...Type.subhead,
    color: Colors.negativeText,
    textAlign: "center",
  },
  busy: {
    position: "absolute",
    right: 16,
    top: 0,
    bottom: 0,
  },
});
