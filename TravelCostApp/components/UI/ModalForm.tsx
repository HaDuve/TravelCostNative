import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  type KeyboardEvent,
  type KeyboardMetrics,
} from "react-native";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors } from "../../constants/theme";
import { layoutFor } from "../../util/layout";

/** Where something is on the screen, in the coordinates of the window. */
export type WindowFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * How much of the bottom inset the keyboard may cover. The footer pads its
 * action by that inset, to keep clear of the home indicator. Above the
 * keyboard the action only needs the room it has above any other edge.
 */
export function insetBehindKeyboard(bottomInset: number, room: number): number {
  return Math.max(0, bottomInset - room);
}

// Lower than any keyboard of an iPad that has keys.
const ACCESSORY_BAR_LIMIT = 200;

/**
 * Whether iOS reports the bar of a hardware keyboard above the number keys.
 * On an iPad it calls that a keyboard 161 pt high, and all that shows of it
 * is "Done" at the side: nothing a sheet has to make room for.
 */
function isAccessoryBar(
  sheet: WindowFrame,
  keyboard: KeyboardMetrics,
  windowHeight: number,
): boolean {
  // only a sheet that floats, as on an iPad: a phone's ends at the bottom
  const floats = sheet.y + sheet.height < windowHeight - 1;
  return floats && keyboard.height < ACCESSORY_BAR_LIMIT;
}

/**
 * How much of the bottom of a sheet the keyboard covers.
 *
 * A sheet on an iPhone ends at the bottom of the screen, so the keyboard
 * covers its own height of it. A sheet on an iPad ends above the bottom of
 * the screen: the keyboard covers less of it, and the bar of a hardware
 * keyboard may not reach it at all. A keyboard that stands beside the sheet
 * covers nothing.
 */
export function keyboardCover(
  sheet: WindowFrame,
  keyboard: KeyboardMetrics,
): number {
  // No keyboard, or one that iOS places at the top of the screen: it does
  // that for a keyboard that fades away instead of sliding down.
  if (keyboard.height <= 0 || keyboard.screenY <= 0) return 0;
  const isBeside =
    keyboard.screenX >= sheet.x + sheet.width ||
    keyboard.screenX + keyboard.width <= sheet.x;
  if (isBeside) return 0;
  const covered = sheet.y + sheet.height - keyboard.screenY;
  return Math.min(Math.max(0, covered), sheet.height);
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
  const behindKeyboard = insetBehindKeyboard(insets.bottom, room);

  const sheetRef = useRef<View>(null);
  const keyboardRef = useRef<KeyboardMetrics | null>(null);
  const liftRef = useRef(0);
  const [lift, setLift] = useState(0);
  // The keyboard listeners are added once and read the newest numbers here.
  const latest = useRef({ viewport, sheetHeight, behindKeyboard });
  latest.current.viewport = viewport;
  latest.current.behindKeyboard = behindKeyboard;

  /** Makes room for the keyboard as it stands now, or takes it back. */
  const makeRoom = useCallback((event?: KeyboardEvent) => {
    const keyboard = keyboardRef.current;
    const liftBy = (next: number) => {
      if (liftRef.current === next) return;
      liftRef.current = next;
      if (next > 0 && event?.duration && event.easing) {
        // rises with the keyboard, as KeyboardAvoidingView does it
        const duration = Math.max(event.duration, 10);
        LayoutAnimation.configureNext({
          duration,
          update: {
            duration,
            type: LayoutAnimation.Types[event.easing] || "keyboard",
          },
        });
      }
      setLift(next);
    };
    if (!keyboard) {
      liftBy(0);
      return;
    }
    const liftAbove = (sheet: WindowFrame) => {
      // the keyboard has moved on while the sheet was measured
      if (keyboardRef.current !== keyboard) return;
      // The keyboard covers the bottom inset, but for the room that keeps
      // the action from touching the keyboard.
      const covered = isAccessoryBar(
        sheet,
        keyboard,
        latest.current.viewport.height,
      )
        ? 0
        : keyboardCover(sheet, keyboard);
      liftBy(Math.max(0, covered - latest.current.behindKeyboard));
    };
    // Without a measurement: a sheet that ends at the bottom of the screen.
    const window = latest.current.viewport;
    const sheetAtTheBottom: WindowFrame = {
      x: 0,
      y: window.height - latest.current.sheetHeight,
      width: window.width,
      height: latest.current.sheetHeight,
    };
    const sheet = sheetRef.current;
    if (!sheet?.measureInWindow) {
      liftAbove(sheetAtTheBottom);
      return;
    }
    // Where the sheet really is: on an iPad it ends above the bottom of the
    // screen and may be narrower than it.
    sheet.measureInWindow((x, y, width, measuredHeight) => {
      // A sheet that is still sliding in is measured below the screen. It
      // is taken for where it will be.
      const isInPlace =
        width > 0 &&
        measuredHeight > 0 &&
        y >= 0 &&
        y + measuredHeight <= window.height + 1;
      liftAbove(
        isInPlace ? { x, y, width, height: measuredHeight } : sheetAtTheBottom,
      );
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== "ios") return undefined;
    // A keyboard that is up already, from the screen below.
    if (Keyboard.isVisible?.()) {
      keyboardRef.current = Keyboard.metrics?.() ?? null;
      makeRoom();
    }
    // iOS says "hide" for a keyboard that floats or is split as well.
    const rising = Keyboard.addListener("keyboardWillShow", (event) => {
      keyboardRef.current = event.endCoordinates;
      makeRoom(event);
    });
    // Once more when keyboard and sheet have come to rest: a form that opens
    // with its keyboard is measured while it still slides in.
    const risen = Keyboard.addListener("keyboardDidShow", (event) => {
      keyboardRef.current = event.endCoordinates;
      makeRoom();
    });
    // The full keyboard called up while the bar of a hardware keyboard
    // shows changes the frame without a new "show". Only a keyboard docked
    // at the bottom counts: a floating one and a leaving one do not.
    const changing = Keyboard.addListener(
      "keyboardWillChangeFrame",
      (event) => {
        const frame = event.endCoordinates;
        const { width, height } = latest.current.viewport;
        const isDocked =
          frame.width >= width - 1 &&
          frame.screenY < height &&
          frame.screenY + frame.height >= height - 1;
        if (!isDocked) return;
        keyboardRef.current = frame;
        makeRoom(event);
      },
    );
    const leaving = Keyboard.addListener("keyboardWillHide", () => {
      keyboardRef.current = null;
      makeRoom();
    });
    return () => {
      rising.remove();
      risen.remove();
      changing.remove();
      leaving.remove();
    };
  }, [makeRoom]);

  if (Platform.OS !== "ios") {
    return (
      <View
        style={styles.container}
        onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
      >
        <KeyboardAvoidingView
          style={styles.container}
          behavior="padding"
          keyboardVerticalOffset={height - sheetHeight - behindKeyboard}
        >
          {children}
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View
      ref={sheetRef}
      testID="modal-form-sheet"
      style={styles.container}
      onLayout={(event) => {
        latest.current.sheetHeight = event.nativeEvent.layout.height;
        // turned or resized while the keyboard is up
        if (keyboardRef.current) makeRoom();
      }}
    >
      <View
        testID="modal-form-above-keyboard"
        style={[styles.container, { paddingBottom: lift }]}
      >
        {children}
      </View>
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
