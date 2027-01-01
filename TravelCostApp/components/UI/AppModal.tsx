import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";

import { Colors, Elevation, Pressed, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { modalCardSize, ModalTokens } from "../../styles/modal-tokens";

export type AppModalProps = {
  isVisible: boolean;
  /** Runs on the header X, a tap outside the card and the system back action. */
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** Extra control between the title and the X, e.g. an InfoButton. */
  headerAccessory?: React.ReactNode;
  /** Lists get the wide card; text and forms keep a readable line length. */
  size?: "text" | "list";
  /** Set when the card holds a text input. */
  avoidKeyboard?: boolean;
  testID?: string;
  backdropTestID?: string;
  closeTestID?: string;
  contentStyle?: StyleProp<ViewStyle>;
  contentTestID?: string;
};

/**
 * The one frame for every in-app modal: a centered card that fades in, with the
 * title on the left and an X on the right. The X is the only way out that a
 * modal draws, so footers hold actions and never "Cancel", "Close" or "Okay".
 */
const AppModal = ({
  isVisible,
  onClose,
  title,
  children,
  headerAccessory,
  size = "text",
  avoidKeyboard = false,
  testID,
  backdropTestID = "app-modal-backdrop",
  closeTestID = "app-modal-close",
  contentStyle,
  contentTestID,
}: AppModalProps) => {
  const layout = useLayoutProfile();
  const viewport = useWindowDimensions();
  const Overlay = avoidKeyboard ? KeyboardAvoidingView : View;

  return (
    <Modal
      visible={isVisible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
      testID={testID}
    >
      <Overlay
        style={styles.overlay}
        {...(avoidKeyboard ? { behavior: "padding" as const } : {})}
      >
        {/* Backdrop is a sibling, not a wrapper: a Pressable/responder around the
            content would claim the touch and stop inner lists from scrolling.
            VoiceOver users get the labelled X instead. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          testID={backdropTestID}
          accessible={false}
        />
        <View
          testID={contentTestID}
          style={[
            styles.card,
            { padding: layout.space(3) },
            modalCardSize(viewport, size),
            contentStyle,
          ]}
        >
          <View style={[styles.header, { marginBottom: layout.space(1) }]}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {headerAccessory}
            <Pressable
              testID={closeTestID}
              accessibilityRole="button"
              accessibilityLabel={i18n.t("close")}
              onPress={onClose}
              style={({ pressed }) => [styles.close, pressed && Pressed.dim]}
            >
              <View style={styles.closeWell}>
                <Ionicons
                  name="close"
                  size={ModalTokens.closeIconSize}
                  color={Colors.ink2}
                />
              </View>
            </Pressable>
          </View>
          {children}
        </View>
      </Overlay>
    </Modal>
  );
};

AppModal.propTypes = {
  isVisible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
  headerAccessory: PropTypes.node,
  size: PropTypes.oneOf(["text", "list"]),
  avoidKeyboard: PropTypes.bool,
  testID: PropTypes.string,
  backdropTestID: PropTypes.string,
  closeTestID: PropTypes.string,
  contentStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  contentTestID: PropTypes.string,
};

export default AppModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: ModalTokens.scrim,
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    // Gives way when the keyboard takes part of the overlay.
    flexShrink: 1,
    backgroundColor: Colors.surface,
    borderRadius: ModalTokens.cardRadius,
    ...Elevation.overlay,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: ModalTokens.touchTarget,
  },
  title: {
    ...Type.title3,
    flex: 1,
    // Keeps a title that wraps clear of the text below it.
    paddingVertical: 8,
  },
  close: {
    width: ModalTokens.touchTarget,
    height: ModalTokens.touchTarget,
    // Lines the well up with the card padding; the target stays 44 pt.
    marginRight: -6,
    alignItems: "center",
    justifyContent: "center",
  },
  closeWell: {
    width: ModalTokens.closeWellSize,
    height: ModalTokens.closeWellSize,
    borderRadius: ModalTokens.closeWellSize / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.sunken,
  },
});
