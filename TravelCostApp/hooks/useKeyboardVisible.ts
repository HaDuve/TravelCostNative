import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

/**
 * Whether the keyboard is up. iOS says so as the keyboard starts to move, so
 * a layout that makes room for it can move along.
 */
export function useKeyboardVisible(): boolean {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const isIOS = Platform.OS === "ios";
    const shown = Keyboard.addListener(
      isIOS ? "keyboardWillShow" : "keyboardDidShow",
      () => setIsVisible(true),
    );
    const hidden = Keyboard.addListener(
      isIOS ? "keyboardWillHide" : "keyboardDidHide",
      () => setIsVisible(false),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return isVisible;
}
