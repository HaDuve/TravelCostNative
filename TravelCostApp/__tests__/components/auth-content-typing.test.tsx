import * as React from "react";
import { DeviceEventEmitter, StyleSheet } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";

import { Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => ({ replace: jest.fn() }) };
});

jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(async () => null),
  secureStoreSetItem: jest.fn(async () => undefined),
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

import AuthContent from "../../components/Auth/AuthContent";
import { renderWithAppProviders } from "../fixtures/app-providers";

function renderSignup(onAuthenticate = jest.fn()) {
  renderWithAppProviders(
    <AuthContent isLogin={false} isConnected onAuthenticate={onAuthenticate} />,
  );
  return onAuthenticate;
}

async function submit() {
  await act(async () => {
    fireEvent.press(screen.getByTestId("auth-submit"));
  });
}

function keyboard(event: "keyboardWillShow" | "keyboardWillHide") {
  act(() => {
    DeviceEventEmitter.emit(event, {
      duration: 250,
      easing: "keyboard",
      endCoordinates: { screenX: 0, screenY: 500, width: 390, height: 336 },
    });
  });
}

describe("sign-up form while it is filled in", () => {
  it("says what is wrong with a field until that field is corrected", async () => {
    const onAuthenticate = renderSignup();

    await submit();

    expect(onAuthenticate).not.toHaveBeenCalled();
    expect(screen.getByText(i18n.t("nameInvalidInfoText"))).toBeTruthy();
    expect(screen.getByText(i18n.t("emailInvalidInfoText"))).toBeTruthy();
    expect(screen.getByText(i18n.t("passwordInvalidInfoText"))).toBeTruthy();

    fireEvent.changeText(screen.getByTestId("auth-email-input"), "a@b.co");

    expect(screen.queryByText(i18n.t("emailInvalidInfoText"))).toBeNull();
    // the other two are still wrong
    expect(screen.getByText(i18n.t("nameInvalidInfoText"))).toBeTruthy();
    expect(screen.getByText(i18n.t("passwordInvalidInfoText"))).toBeTruthy();
  });

  it("checks a corrected field again with the next try", async () => {
    renderSignup();
    await submit();

    fireEvent.changeText(screen.getByTestId("auth-email-input"), "still wrong");
    expect(screen.queryByText(i18n.t("emailInvalidInfoText"))).toBeNull();

    await submit();
    expect(screen.getByText(i18n.t("emailInvalidInfoText"))).toBeTruthy();
  });

  it("gives the room of the icon and the intro line to the fields while the keyboard is up", () => {
    renderSignup();
    expect(screen.getByTestId("auth-app-icon")).toBeTruthy();
    expect(screen.getByTestId("auth-subtitle")).toBeTruthy();

    keyboard("keyboardWillShow");

    expect(screen.queryByTestId("auth-app-icon")).toBeNull();
    expect(screen.queryByTestId("auth-subtitle")).toBeNull();
    // what is needed to sign up stays
    expect(screen.getByTestId("auth-name-input")).toBeTruthy();
    expect(screen.getByTestId("auth-email-input")).toBeTruthy();
    expect(screen.getByTestId("auth-password-input")).toBeTruthy();
    expect(screen.getByTestId("auth-submit")).toBeTruthy();

    keyboard("keyboardWillHide");

    expect(screen.getByTestId("auth-app-icon")).toBeTruthy();
    expect(screen.getByTestId("auth-subtitle")).toBeTruthy();
  });

  it("closes up the form while the keyboard is up, so that the button stays in sight", () => {
    const gapOf = (testID: string) =>
      StyleSheet.flatten(screen.getByTestId(testID).props.style).gap;
    renderSignup();
    const atRest = { form: gapOf("auth-form"), fields: gapOf("auth-fields") };

    keyboard("keyboardWillShow");

    expect(gapOf("auth-form")).toBeLessThan(atRest.form);
    expect(gapOf("auth-fields")).toBeLessThan(atRest.fields);
    // A title, three fields and the button have four gaps between them: what
    // they give back is more than the line that says what is wrong with a field.
    const givenBack =
      2 * (atRest.form - gapOf("auth-form")) +
      2 * (atRest.fields - gapOf("auth-fields"));
    expect(givenBack).toBeGreaterThanOrEqual(Type.footnote.lineHeight);

    keyboard("keyboardWillHide");

    expect(gapOf("auth-form")).toBe(atRest.form);
    expect(gapOf("auth-fields")).toBe(atRest.fields);
  });
});
