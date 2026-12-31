import * as React from "react";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light", Medium: "Medium" },
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.0.0" } },
}));

jest.mock("../../util/http", () => ({
  storeFeedback: jest.fn(async () => {}),
}));

jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn(), hide: jest.fn() },
}));

jest.mock("expo-store-review", () => ({
  isAvailableAsync: jest.fn(async () => true),
  requestReview: jest.fn(async () => {}),
}));

jest.mock("../../store/secure-storage", () => ({
  secureStoreSetObject: jest.fn(async () => {}),
}));

import { fireEvent, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import * as StoreReview from "expo-store-review";

import FeedbackForm from "../../components/FeedbackForm/FeedbackForm";
import ErrorOverlay from "../../components/UI/ErrorOverlay";
import RatingModal from "../../screens/RatingModal";
import { i18n } from "../../i18n/i18n";
import { storeFeedback } from "../../util/http";
import { renderWithAppProviders } from "../fixtures/app-providers";

describe("modal footer ActionRowStack pattern", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("FeedbackForm", () => {
    it("disables submit until feedback text is entered", () => {
      const screen = renderWithAppProviders(
        <FeedbackForm isVisible onClose={jest.fn()} />,
        { wrapNavigation: false }
      );

      const submitDisabledStyle = StyleSheet.flatten(
        typeof screen.getByTestId("feedback-submit").props.style === "function"
          ? screen.getByTestId("feedback-submit").props.style({ pressed: false })
          : screen.getByTestId("feedback-submit").props.style
      ) as Record<string, unknown>;
      expect(submitDisabledStyle.opacity).toBe(0.45);

      fireEvent.changeText(
        screen.getByPlaceholderText(i18n.t("feedbackPlaceholder")),
        "Love the budget splits!"
      );

      const submitEnabledStyle = StyleSheet.flatten(
        typeof screen.getByTestId("feedback-submit").props.style === "function"
          ? screen.getByTestId("feedback-submit").props.style({ pressed: false })
          : screen.getByTestId("feedback-submit").props.style
      ) as Record<string, unknown>;
      expect(submitEnabledStyle.opacity).toBeUndefined();
    });

    it("offers submit as the only row and closes with the X", () => {
      const onClose = jest.fn();
      const screen = renderWithAppProviders(
        <FeedbackForm isVisible onClose={onClose} />,
        { wrapNavigation: false }
      );

      expect(screen.getByText(i18n.t("submit"))).toBeTruthy();
      expect(screen.queryByText(i18n.t("cancel"))).toBeNull();

      fireEvent.press(screen.getByTestId("feedback-close"));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("keeps the text when the form is closed", () => {
      const screen = renderWithAppProviders(
        <FeedbackForm isVisible onClose={jest.fn()} />,
        { wrapNavigation: false }
      );
      const typeInto = () =>
        screen.getByPlaceholderText(i18n.t("feedbackPlaceholder"));

      fireEvent.changeText(typeInto(), "Half a thought");
      fireEvent.press(screen.getByTestId("feedback-close"));

      expect(typeInto().props.value).toBe("Half a thought");
    });

    it("says inside the form that sending failed and keeps the text", async () => {
      jest.mocked(storeFeedback).mockRejectedValueOnce(new Error("offline"));
      const onClose = jest.fn();
      const screen = renderWithAppProviders(
        <FeedbackForm isVisible onClose={onClose} />,
        { wrapNavigation: false }
      );

      fireEvent.changeText(
        screen.getByPlaceholderText(i18n.t("feedbackPlaceholder")),
        "Love the budget splits!"
      );
      fireEvent.press(screen.getByTestId("feedback-submit"));

      expect(await screen.findByTestId("feedback-error")).toBeTruthy();
      expect(
        screen.getByPlaceholderText(i18n.t("feedbackPlaceholder")).props.value
      ).toBe("Love the budget splits!");
      expect(onClose).not.toHaveBeenCalled();
    });

    it("does not submit when disabled", () => {
      const screen = renderWithAppProviders(
        <FeedbackForm isVisible onClose={jest.fn()} />,
        { wrapNavigation: false }
      );

      fireEvent.press(screen.getByTestId("feedback-submit"));
      expect(storeFeedback).not.toHaveBeenCalled();
    });
  });

  describe("RatingModal", () => {
    it("offers rate and never as rows, and later as the X", async () => {
      const setIsModalVisible = jest.fn();
      const screen = renderWithAppProviders(
        <RatingModal isModalVisible setIsModalVisible={setIsModalVisible} />,
        { wrapNavigation: false }
      );

      expect(screen.getByTestId("rating-modal-rate")).toBeTruthy();
      expect(screen.getByTestId("rating-modal-never")).toBeTruthy();

      fireEvent.press(screen.getByTestId("rating-modal-later"));
      await waitFor(() =>
        expect(setIsModalVisible).toHaveBeenCalledWith(false)
      );
    });

    it("opens the system review prompt from Rate", async () => {
      const screen = renderWithAppProviders(
        <RatingModal isModalVisible setIsModalVisible={jest.fn()} />,
        { wrapNavigation: false }
      );

      fireEvent.press(screen.getByTestId("rating-modal-rate"));

      await waitFor(() =>
        expect(StoreReview.requestReview).toHaveBeenCalledTimes(1)
      );
    });
  });

  describe("ErrorOverlay", () => {
    it("renders a single primary confirm row without chevron", () => {
      const onConfirm = jest.fn();
      const screen = renderWithAppProviders(
        <ErrorOverlay message="Sync failed" onConfirm={onConfirm} />,
        { wrapNavigation: false }
      );

      expect(screen.getByText(i18n.t("okay"))).toBeTruthy();
      expect(screen.queryByText("›")).toBeNull();

      fireEvent.press(screen.getByText(i18n.t("okay")));
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });
});
