import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlobalStyles } from "../../constants/styles";

/**
 * Body of a full-screen modal with inputs: header, scrolling fields and a
 * FormFooter that stays above the keyboard.
 */
const ModalForm = ({ children }: { children: React.ReactNode }) => {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [sheetHeight, setSheetHeight] = useState(height);

  return (
    <View
      style={styles.container}
      onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior="padding"
        // An iOS sheet starts below the top of the screen, and the keyboard
        // already covers the bottom inset.
        keyboardVerticalOffset={height - sheetHeight - insets.bottom}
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
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
});
