import { Alert } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import { usePreventRemove } from "@react-navigation/native";

import { useConfirmDiscard } from "../../hooks/useConfirmDiscard";
import { i18n } from "../../i18n/i18n";

const mockDispatch = jest.fn();

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ dispatch: mockDispatch }),
  usePreventRemove: jest.fn(),
}));

const lastGuard = () => jest.mocked(usePreventRemove).mock.lastCall!;

describe("useConfirmDiscard", () => {
  beforeEach(() => jest.clearAllMocks());

  it("only guards a form with edits, and discards when confirmed", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const { rerender } = renderHook(
      ({ hasEdits }: { hasEdits: boolean }) => useConfirmDiscard(hasEdits),
      { initialProps: { hasEdits: false } }
    );
    expect(lastGuard()[0]).toBe(false);

    rerender({ hasEdits: true });
    const [isGuarded, onLeaving] = lastGuard();
    expect(isGuarded).toBe(true);

    const action = { type: "GO_BACK" };
    onLeaving({ data: { action } });
    const buttons = alert.mock.calls[0][2]!;
    expect(mockDispatch).not.toHaveBeenCalled();
    buttons.find(({ text }) => text === i18n.t("tripFormDiscard"))!.onPress!();
    expect(mockDispatch).toHaveBeenCalledWith(action);
    alert.mockRestore();
  });

  it("leaves without asking once saved", () => {
    const { result } = renderHook(() => useConfirmDiscard(true));
    const navigate = jest.fn();

    act(() => result.current(navigate));

    expect(lastGuard()[0]).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
