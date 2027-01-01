import * as React from "react";
import { DeviceEventEmitter, StyleSheet, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import ModalForm, {
  insetBehindKeyboard,
  keyboardCover,
  type WindowFrame,
} from "../../components/UI/ModalForm";
import { layoutFor } from "../../util/layout";

// Every view in a test measures itself with these.
const MockNativeMethods = jest.requireActual(
  "react-native/jest/MockNativeMethods",
);

/** iPhone 17 Pro, portrait. */
const PHONE = { width: 402, height: 874 };
/** A page sheet on it: starts 62 pt below the top, ends at the bottom. */
const PHONE_SHEET = { x: 0, y: 62, width: 402, height: 812 };
const PHONE_KEYBOARD = { screenX: 0, screenY: 538, width: 402, height: 336 };

/** An 11 inch iPad on its side. */
const PAD = { width: 1024, height: 768 };
/** A sheet on it: a card in the middle, 40 pt above the bottom. */
const PAD_SHEET = { x: 164, y: 40, width: 696, height: 688 };

type Keyboard = typeof PHONE_KEYBOARD;

function renderForm({
  window = PHONE,
  bottomInset = 0,
  sheet = PHONE_SHEET as WindowFrame | null,
  sheetHeight = sheet?.height ?? PHONE_SHEET.height,
} = {}) {
  jest
    .spyOn(jest.requireActual("react-native"), "useWindowDimensions")
    .mockReturnValue({ ...window, scale: 3, fontScale: 1 });
  MockNativeMethods.measureInWindow.mockImplementation(
    (callback: (...frame: number[]) => void) =>
      sheet
        ? callback(sheet.x, sheet.y, sheet.width, sheet.height)
        : callback(0, 0, 0, 0),
  );
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, ...window },
        insets: { top: 0, left: 0, right: 0, bottom: bottomInset },
      }}
    >
      <ModalForm>
        <Text>fields</Text>
      </ModalForm>
    </SafeAreaProvider>,
  );
  fireEvent(screen.getByTestId("modal-form-sheet"), "layout", {
    nativeEvent: {
      layout: { x: 0, y: 0, width: window.width, height: sheetHeight },
    },
  });
}

function keyboard(
  event:
    | "keyboardWillShow"
    | "keyboardDidShow"
    | "keyboardWillHide"
    | "keyboardWillChangeFrame",
  endCoordinates: Keyboard = PHONE_KEYBOARD,
) {
  act(() => {
    DeviceEventEmitter.emit(event, {
      duration: 250,
      easing: "keyboard",
      endCoordinates,
    });
  });
}

/** How far the fields and the footer are lifted above the keyboard. */
const lift = () =>
  StyleSheet.flatten(
    screen.getByTestId("modal-form-above-keyboard").props.style,
  ).paddingBottom as number;

describe("insetBehindKeyboard", () => {
  it("leaves the room for the action out of what the keyboard covers", () => {
    expect(insetBehindKeyboard(34, 12)).toBe(22);
  });

  it("covers nothing where the inset is smaller than that room", () => {
    expect(insetBehindKeyboard(0, 12)).toBe(0);
    expect(insetBehindKeyboard(8, 12)).toBe(0);
  });
});

describe("keyboardCover", () => {
  it("is the height of the keyboard for a sheet that ends at the bottom of the screen", () => {
    expect(keyboardCover(PHONE_SHEET, PHONE_KEYBOARD)).toBe(336);
  });

  it("is less than the keyboard for a sheet that ends above the bottom of the screen", () => {
    const docked = { screenX: 0, screenY: 368, width: 1024, height: 400 };

    // the sheet ends at 728, the keyboard starts at 368
    expect(keyboardCover(PAD_SHEET, docked)).toBe(360);
  });

  it("is what is left of the bar of a hardware keyboard", () => {
    const bar = { screenX: 0, screenY: 713, width: 1024, height: 55 };

    expect(keyboardCover(PAD_SHEET, bar)).toBe(15);
  });

  it("is nothing for a keyboard that does not reach up to the sheet", () => {
    const bar = { screenX: 0, screenY: 738, width: 1024, height: 30 };

    expect(keyboardCover(PAD_SHEET, bar)).toBe(0);
  });

  it("is nothing for a keyboard that stands beside the sheet", () => {
    const right = { screenX: 900, screenY: 640, width: 124, height: 128 };
    const left = { screenX: 0, screenY: 640, width: 164, height: 128 };

    expect(keyboardCover(PAD_SHEET, right)).toBe(0);
    expect(keyboardCover(PAD_SHEET, left)).toBe(0);
  });

  it("is nothing without a keyboard, or for one that iOS reports at the top of the screen", () => {
    expect(keyboardCover(PHONE_SHEET, { ...PHONE_KEYBOARD, height: 0 })).toBe(
      0,
    );
    expect(keyboardCover(PHONE_SHEET, { ...PHONE_KEYBOARD, screenY: 0 })).toBe(
      0,
    );
  });

  it("is never more than the sheet", () => {
    const huge = { screenX: 0, screenY: 10, width: 402, height: 864 };

    expect(keyboardCover(PHONE_SHEET, huge)).toBe(PHONE_SHEET.height);
  });
});

describe("ModalForm", () => {
  afterEach(() => {
    // React Native remembers a keyboard that was never hidden.
    act(() => {
      DeviceEventEmitter.emit("keyboardDidHide", {});
    });
    jest.restoreAllMocks();
    MockNativeMethods.measureInWindow.mockReset();
  });

  it("gives the whole sheet to the form while there is no keyboard", () => {
    renderForm();

    expect(lift()).toBe(0);
  });

  it("lifts the footer by the whole keyboard where there is no home indicator", () => {
    renderForm();

    keyboard("keyboardWillShow");

    expect(lift()).toBe(336);
  });

  it("lifts the footer so that its action stays clear of the keyboard on a phone with a home indicator", () => {
    const room = layoutFor(PHONE).space(2);
    renderForm({ bottomInset: 34 });

    keyboard("keyboardWillShow");

    // The keyboard may cover the inset below the action, but for that room.
    expect(lift()).toBe(336 - (34 - room));
  });

  it("gives the room back when the keyboard leaves", () => {
    renderForm();
    keyboard("keyboardWillShow");

    keyboard("keyboardWillHide");

    expect(lift()).toBe(0);
  });

  it("lifts the footer of a sheet on an iPad only by what the keyboard covers of it", () => {
    renderForm({ window: PAD, sheet: PAD_SHEET });

    keyboard("keyboardWillShow", {
      screenX: 0,
      screenY: 368,
      width: 1024,
      height: 400,
    });

    expect(lift()).toBe(360);
  });

  it("leaves the footer where it is for the bar of a hardware keyboard that stands beside the sheet", () => {
    renderForm({ window: PAD, sheet: PAD_SHEET });

    keyboard("keyboardWillShow", {
      screenX: 900,
      screenY: 640,
      width: 124,
      height: 128,
    });

    expect(lift()).toBe(0);
  });

  it("takes a sheet that cannot be measured for one that ends at the bottom of the screen", () => {
    renderForm({ sheet: null, sheetHeight: 812 });

    keyboard("keyboardWillShow");

    expect(lift()).toBe(336);
  });

  it("takes a sheet that is still sliding in for where it will be", () => {
    // measured below the screen, on its way up
    renderForm({
      sheet: { x: 0, y: 874, width: 402, height: 812 },
      sheetHeight: 812,
    });

    keyboard("keyboardWillShow");

    expect(lift()).toBe(336);
  });

  it("measures again once the keyboard has come to rest", () => {
    // a sheet on an iPad, measured while it slides in
    renderForm({
      window: PAD,
      sheet: { ...PAD_SHEET, y: 768 },
      sheetHeight: PAD_SHEET.height,
    });
    const docked = { screenX: 0, screenY: 368, width: 1024, height: 400 };
    keyboard("keyboardWillShow", docked);
    expect(lift()).toBe(400);

    MockNativeMethods.measureInWindow.mockImplementation(
      (callback: (...frame: number[]) => void) =>
        callback(PAD_SHEET.x, PAD_SHEET.y, PAD_SHEET.width, PAD_SHEET.height),
    );
    keyboard("keyboardDidShow", docked);

    expect(lift()).toBe(360);
  });

  it("leaves the footer of an iPad sheet where it is for the bar a hardware keyboard shows above the number keys", () => {
    renderForm({ window: PAD, sheet: PAD_SHEET });

    // iOS reports 161 pt of full width, and nothing but "Done" at its right
    keyboard("keyboardWillShow", {
      screenX: 0,
      screenY: 607,
      width: 1024,
      height: 161,
    });

    expect(lift()).toBe(0);
  });

  it("lifts the footer when the full keyboard is called up without being shown anew", () => {
    renderForm({ window: PAD, sheet: PAD_SHEET });

    keyboard("keyboardWillChangeFrame", {
      screenX: 0,
      screenY: 368,
      width: 1024,
      height: 400,
    });

    expect(lift()).toBe(360);
  });

  it("pays no heed to a changed frame of a keyboard that floats or leaves", () => {
    renderForm({ window: PAD, sheet: PAD_SHEET });

    keyboard("keyboardWillChangeFrame", {
      screenX: 300,
      screenY: 300,
      width: 320,
      height: 260,
    });
    expect(lift()).toBe(0);

    keyboard("keyboardWillChangeFrame", {
      screenX: 0,
      screenY: 768,
      width: 1024,
      height: 400,
    });
    expect(lift()).toBe(0);
  });
});
