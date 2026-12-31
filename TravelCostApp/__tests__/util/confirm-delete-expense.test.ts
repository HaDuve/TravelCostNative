import { Alert, type AlertButton } from "react-native";

import { i18n } from "../../i18n/i18n";
import { confirmDeleteExpense } from "../../util/confirm-delete-expense";

describe("confirmDeleteExpense", () => {
  const handlers = {
    onDeleteOne: jest.fn(),
    onDeleteRange: jest.fn(),
    onCancel: jest.fn(),
  };
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => alertSpy.mockRestore());

  const press = (label: string) => {
    const buttons: AlertButton[] = alertSpy.mock.calls[0][2];
    buttons.find((button) => button.text === label)?.onPress?.();
  };

  it("deletes nothing when a Ranged expense prompt is cancelled", () => {
    confirmDeleteExpense({ description: "Hotel", rangeId: "r1", ...handlers });

    press(i18n.t("cancel"));

    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onDeleteOne).not.toHaveBeenCalled();
    expect(handlers.onDeleteRange).not.toHaveBeenCalled();
  });

  it("names both scopes of a Ranged expense and runs only the chosen one", () => {
    confirmDeleteExpense({ description: "Hotel", rangeId: "r1", ...handlers });

    press(i18n.t("deleteRangeOneDay"));
    expect(handlers.onDeleteOne).toHaveBeenCalledTimes(1);
    expect(handlers.onDeleteRange).not.toHaveBeenCalled();

    press(i18n.t("deleteRangeAllDays"));
    expect(handlers.onDeleteRange).toHaveBeenCalledTimes(1);
  });

  it("says which Expense the question is about", () => {
    confirmDeleteExpense({ description: " Coffee ", ...handlers });

    const [title, message] = alertSpy.mock.calls[0];
    expect(title).toBe(i18n.t("sureExt"));
    expect(message).toBe("Coffee");
  });

  it("asks the question alone for an Expense without a Description", () => {
    confirmDeleteExpense({ description: "  ", ...handlers });

    expect(alertSpy.mock.calls[0][1]).toBeUndefined();
  });

  it("asks a plain Cancel / Delete question for a single expense", () => {
    confirmDeleteExpense({ description: "Coffee", ...handlers });

    const labels = alertSpy.mock.calls[0][2].map((b: AlertButton) => b.text);
    expect(labels).toEqual([i18n.t("cancel"), i18n.t("delete")]);

    press(i18n.t("delete"));
    expect(handlers.onDeleteOne).toHaveBeenCalledTimes(1);
  });
});
