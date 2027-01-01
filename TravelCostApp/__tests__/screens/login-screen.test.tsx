import * as React from "react";
import { AccessibilityInfo } from "react-native";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => ({ replace: jest.fn() }) };
});

jest.mock("../../util/auth", () => ({
  login: jest.fn(),
}));

jest.mock("../../util/http", () => ({
  fetchTrip: jest.fn(),
  fetchUser: jest.fn(),
  getAllExpenses: jest.fn(),
  getTravellers: jest.fn(),
  touchMyTraveler: jest.fn(),
  updateUser: jest.fn(),
}));

jest.mock("../../components/Premium/PremiumConstants", () => ({
  loadKeys: jest.fn(async () => ({ REVCAT_G: "", REVCAT_A: "" })),
  setAttributesAsync: jest.fn(async () => undefined),
}));

jest.mock("react-native-purchases", () => ({
  configure: jest.fn(),
  collectDeviceIdentifiers: jest.fn(async () => undefined),
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("../../util/create-implicit-default-for-user", () => ({
  createImplicitDefaultForUser: jest.fn(async () => undefined),
}));

jest.mock("../../util/activate-trip", () => ({
  activateTrip: jest.fn(async () => undefined),
}));

jest.mock("../../util/active-trip-id", () => ({
  getActiveTripId: jest.fn(async () => null),
}));

jest.mock("../../store/secure-storage", () => ({
  secureStoreSetItem: jest.fn(async () => undefined),
  secureStoreGetItem: jest.fn(async () => null),
}));

jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn(), hide: jest.fn() },
}));

import LoginScreen from "../../screens/LoginScreen";
import { en } from "../../i18n/supportedLanguages";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { login } from "../../util/auth";

const mockedLogin = login as jest.MockedFunction<typeof login>;

/** What axios throws when Firebase answers a sign-in with an error. */
function firebaseAnswer(status: number, message: string) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data: { error: { message } } },
  });
}

function renderLogin() {
  const logout = jest.fn();
  renderWithAppProviders(<LoginScreen />, {
    network: { isConnected: true, strongConnection: true },
    auth: { logout },
  });
  return { logout };
}

async function logInWith(email: string, password: string) {
  fireEvent.changeText(screen.getByTestId("auth-email-input"), email);
  fireEvent.changeText(screen.getByTestId("auth-password-input"), password);
  fireEvent.press(screen.getByTestId("auth-submit"));
  await waitFor(() => expect(mockedLogin).toHaveBeenCalled());
}

describe("login that does not get through", () => {
  let announce: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    announce = jest
      .spyOn(AccessibilityInfo, "announceForAccessibility")
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    announce.mockRestore();
  });

  it("says that the email or the password is wrong, until one of them is corrected", async () => {
    mockedLogin.mockRejectedValue(
      firebaseAnswer(400, "INVALID_LOGIN_CREDENTIALS"),
    );
    const { logout } = renderLogin();

    await logInWith("nomad@example.com", "not-my-password");

    const message = await screen.findByTestId("auth-error");
    expect(message.props.children).toBe(en.loginWrongCredentialsText);
    expect(message.props.accessibilityRole).toBe("alert");
    expect(announce).toHaveBeenCalledWith(en.loginWrongCredentialsText);
    expect(logout).toHaveBeenCalled();

    fireEvent.changeText(screen.getByTestId("auth-password-input"), "s");

    expect(screen.queryByTestId("auth-error")).toBeNull();
  });

  it("does not blame the password when the server gives no answer", async () => {
    mockedLogin.mockRejectedValue(new Error("Network Error"));
    renderLogin();

    await logInWith("nomad@example.com", "my-password");

    const message = await screen.findByTestId("auth-error");
    expect(message.props.children).toBe(en.loginFailedText);
  });

  it("shows no message before the first attempt and none while the next one runs", async () => {
    mockedLogin.mockRejectedValueOnce(
      firebaseAnswer(400, "INVALID_LOGIN_CREDENTIALS"),
    );
    renderLogin();
    expect(screen.queryByTestId("auth-error")).toBeNull();

    await logInWith("nomad@example.com", "not-my-password");
    await screen.findByTestId("auth-error");

    // The second attempt never answers: the loading screen has no message.
    mockedLogin.mockReturnValue(new Promise(() => undefined));
    fireEvent.changeText(screen.getByTestId("auth-password-input"), "secret12");
    fireEvent.press(screen.getByTestId("auth-submit"));

    await waitFor(() => expect(mockedLogin).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId("auth-error")).toBeNull();
    expect(screen.queryByTestId("auth-submit")).toBeNull();
  });
});
