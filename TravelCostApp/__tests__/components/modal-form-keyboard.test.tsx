import * as React from "react";
import { KeyboardAvoidingView, Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import ModalForm, { insetBehindKeyboard } from "../../components/UI/ModalForm";

/** iPhone 17 Pro, portrait. */
const SCREEN = { width: 402, height: 874 };

function renderForm(bottomInset: number, sheetHeight: number) {
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, ...SCREEN },
        insets: { top: 0, left: 0, right: 0, bottom: bottomInset },
      }}
    >
      <ModalForm>
        <Text>fields</Text>
      </ModalForm>
    </SafeAreaProvider>,
  );
  const avoiding = screen.UNSAFE_getByType(KeyboardAvoidingView);
  // the sheet itself is the view around the keyboard-avoiding one
  fireEvent(avoiding.parent ?? avoiding, "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 402, height: sheetHeight } },
  });
  return () =>
    screen.UNSAFE_getByType(KeyboardAvoidingView).props
      .keyboardVerticalOffset as number;
}

describe("insetBehindKeyboard", () => {
  it("leaves the room for the action out of what the keyboard covers", () => {
    expect(insetBehindKeyboard(34, 12)).toBe(22);
  });

  it("covers nothing where the inset is smaller than that room", () => {
    expect(insetBehindKeyboard(0, 12)).toBe(0);
    expect(insetBehindKeyboard(8, 12)).toBe(0);
  });
});

describe("ModalForm", () => {
  beforeEach(() => {
    jest
      .spyOn(jest.requireActual("react-native"), "useWindowDimensions")
      .mockReturnValue({ ...SCREEN, scale: 3, fontScale: 1 });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("lifts the footer so that its action stays clear of the keyboard on a phone with a home indicator", () => {
    // a page sheet starts 62 pt below the top of the screen
    const offset = renderForm(34, 812);

    // The keyboard may cover 22 of the 34 pt below the action: 12 pt stay.
    expect(offset()).toBe(874 - 812 - 22);
  });

  it("lifts the footer by the whole keyboard where there is no home indicator", () => {
    const offset = renderForm(0, 812);

    expect(offset()).toBe(874 - 812);
  });
});
