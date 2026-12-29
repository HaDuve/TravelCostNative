import * as React from "react";

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

import { fireEvent } from "@testing-library/react-native";

import ExpenseTemplateHelpModal from "../../components/ManageExpense/ExpenseTemplateHelpModal";
import ExpenseTemplatePickerModal from "../../components/ManageExpense/ExpenseTemplatePickerModal";
import { i18n } from "../../i18n/i18n";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

describe("ExpenseTemplatePickerModal", () => {
  it("requests more templates when the list reaches the end", () => {
    const onLoadMore = jest.fn();
    const templates = [makeExpense({ id: "e-1", description: "Coffee shop" })];

    const screen = renderWithAppProviders(
      <ExpenseTemplatePickerModal
        isVisible
        onClose={jest.fn()}
        templates={templates}
        topDuplicateCount={0}
        onSelectTemplate={jest.fn()}
        onLoadMore={onLoadMore}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("expense-template-picker-list"), "onEndReached");

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it("closes the help modal with the X and draws no footer row", () => {
    const onClose = jest.fn();
    const screen = renderWithAppProviders(
      <ExpenseTemplateHelpModal isVisible onClose={onClose} />,
      { wrapNavigation: false }
    );

    expect(screen.getByTestId("expense-template-help-modal")).toBeTruthy();
    expect(screen.queryByTestId("action-row-stack")).toBeNull();
    fireEvent.press(screen.getByTestId("info-modal-close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the title with an X and no cancel row", () => {
    const templates = [makeExpense({ id: "e-1", description: "Coffee shop" })];

    const screen = renderWithAppProviders(
      <ExpenseTemplatePickerModal
        isVisible
        onClose={jest.fn()}
        templates={templates}
        topDuplicateCount={0}
        onSelectTemplate={jest.fn()}
        onLoadMore={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    expect(screen.getByText(i18n.t("templateExpenses"))).toBeTruthy();
    expect(screen.getByTestId("expense-template-picker-close")).toBeTruthy();
    expect(screen.queryByText(i18n.t("cancel"))).toBeNull();
  });
});
