import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors } from "../../constants/theme";
import { layoutFor } from "../../util/layout";

/**
 * How much of the bottom inset the keyboard may cover. The footer pads its
 * action by that inset, to keep clear of the home indicator. Above the
 * keyboard the action only needs the room it has above any other edge.
 */
export function insetBehindKeyboard(bottomInset: number, room: number): number {
  return Math.max(0, bottomInset - room);
}

/**
 * Body of a full-screen modal with inputs: header, scrolling fields and a
 * FormFooter that stays above the keyboard.
 */
const ModalForm = ({ children }: { children: React.ReactNode }) => {
  const viewport = useWindowDimensions();
  const { height } = viewport;
  const insets = useSafeAreaInsets();
  const [sheetHeight, setSheetHeight] = useState(height);
  // what ModalFooter leaves below its action where there is no inset
  const room = layoutFor(viewport).space(2);

  return (
    <View
      style={styles.container}
      onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior="padding"
        // An iOS sheet starts below the top of the screen, and the keyboard
        // covers the bottom inset, but for the room that keeps the action
        // from touching the keyboard.
        keyboardVerticalOffset={
          height - sheetHeight - insetBehindKeyboard(insets.bottom, room)
        }
      >
        {children}
      </KeyboardAvoidingView>
    </View>
  );
};

export default ModalForm;

ModalForm.propTypes = {
  children: PropTypes.node.isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
});
