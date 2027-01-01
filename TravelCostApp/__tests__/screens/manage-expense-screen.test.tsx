import * as React from "react";

// The form is a unit of its own (expense-form tests): this test covers what
// the screen hands over to it.
const mockExpenseForm = jest.fn();
jest.mock("../../components/ManageExpense/ExpenseForm", () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockExpenseForm(props);
    return null;
  },
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
  NotificationFeedbackType: { Success: "Success" },
}));

jest.mock("react-native-toast-message/lib/src/Toast", () => ({
  Toast: { show: jest.fn(), hide: jest.fn() },
}));

import ManageExpense from "../../screens/ManageExpense";
import { i18n } from "../../i18n/i18n";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

const { Toast } = jest.requireMock(
  "react-native-toast-message/lib/src/Toast"
) as { Toast: { show: jest.Mock } };

function renderScreen(
  params: Record<string, unknown> = {},
  expenses = [makeExpense({ id: "e1", description: "Ramen" })],
  /** The screens of the stack from the tabs up, the form last. */
  stack?: string[]
) {
  const navigation = {
    navigate: jest.fn(),
    pop: jest.fn(),
    popToTop: jest.fn(),
    goBack: jest.fn(),
    ...(stack
      ? { getState: () => ({ routes: stack.map((key) => ({ key })) }) }
      : {}),
  };
  renderWithAppProviders(
    <ManageExpense
      route={{ params, key: stack?.[stack.length - 1] }}
      navigation={navigation}
    />,
    { wrapNavigation: false, expenses: { expenses } }
  );
  const calls = mockExpenseForm.mock.calls;
  return { navigation, form: calls.length ? calls[calls.length - 1][0] : null };
}

describe("ManageExpense screen", () => {
  beforeEach(() => {
    mockExpenseForm.mockClear();
    Toast.show.mockClear();
  });

  it("opens an empty form to add an Expense, without a delete action", () => {
    const { form, navigation } = renderScreen();

    expect(form.isEditing).toBe(false);
    expect(form.submitButtonLabel).toBe(i18n.t("add"));
    expect(form.onDelete).toBeUndefined();
    expect(form.defaultValues).toBeUndefined();
    expect(form.navigation).toBe(navigation);
    expect(form.onSubmit).toEqual(expect.any(Function));
    expect(form.onCancel).toEqual(expect.any(Function));
  });

  it("is left with the X as the first sheet above the tabs, and with the chevron after the category sheet", () => {
    // edited from the list of Expenses: the form is the only sheet
    expect(
      renderScreen({ expenseId: "e1" }, undefined, ["tabs", "form"]).form
        .leading
    ).toBe("close");
    // added with the plus button: the sheet that picks the category lies
    // below, and leaving the form goes back to it
    expect(
      renderScreen({ pickedCat: "food" }, undefined, [
        "tabs",
        "category",
        "form",
      ]).form.leading
    ).toBe("back");
    // where the stack cannot be read, the X
    expect(renderScreen().form.leading).toBe("close");
  });

  it("opens the form of the Expense that is edited, with its delete action", () => {
    const { form } = renderScreen({ expenseId: "e1" });

    expect(form.isEditing).toBe(true);
    expect(form.editedExpenseId).toBe("e1");
    expect(form.submitButtonLabel).toBe(i18n.t("update"));
    expect(form.onDelete).toEqual(expect.any(Function));
    expect(form.defaultValues).toEqual(
      expect.objectContaining({ id: "e1", description: "Ramen" })
    );
  });

  it("hands over what was picked on the way: category, icon and day", () => {
    const tempValues = { description: "Half typed" };
    const { form } = renderScreen({
      pickedCat: "food",
      iconName: "restaurant",
      newCat: true,
      dateISO: "2026-05-11",
      tempValues,
    });

    expect(form).toEqual(
      expect.objectContaining({
        pickedCat: "food",
        iconName: "restaurant",
        newCat: true,
        dateISO: "2026-05-11",
        // what was typed before the detour wins over the stored Expense
        defaultValues: tempValues,
      })
    );
  });

  it("leaves with a message when the Expense to edit is gone", () => {
    const { form, navigation } = renderScreen({ expenseId: "deleted" });

    expect(form).toBeNull();
    expect(navigation.popToTop).toHaveBeenCalledTimes(1);
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error" })
    );
  });
});
