import * as React from "react";
import { within } from "@testing-library/react-native";

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

import MyBudgetsHubActions from "../../components/ProfileOutput/MyBudgetsHubActions";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { fireEvent } from "@testing-library/react-native";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";

const CHEVRON = "icon-chevron-forward";

describe("MyBudgetsHubActions", () => {
  beforeEach(() => {
    jest.mocked(trackEvent).mockClear();
  });

  it("shows chevrons on navigation rows to join or add another budget", () => {
    const screen = renderWithAppProviders(
      <MyBudgetsHubActions onJoin={jest.fn()} onAddAnother={jest.fn()} />,
      { wrapNavigation: false },
    );

    expect(
      within(screen.getByTestId("my-budgets-add-another")).getByTestId(CHEVRON),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId("my-budgets-join")).getByTestId(CHEVRON),
    ).toBeTruthy();
  });

  it("opens joining without counting it as joined yet", () => {
    const onJoin = jest.fn();
    const screen = renderWithAppProviders(
      <MyBudgetsHubActions onJoin={onJoin} onAddAnother={jest.fn()} />,
      { wrapNavigation: false },
    );

    fireEvent.press(screen.getByTestId("my-budgets-join"));
    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(trackEvent).not.toHaveBeenCalledWith(VexoEvents.TRIP_JOINED);
  });

  it("calls onAddAnother when Add another budget is pressed", () => {
    const onAddAnother = jest.fn();
    const screen = renderWithAppProviders(
      <MyBudgetsHubActions onJoin={jest.fn()} onAddAnother={onAddAnother} />,
      { wrapNavigation: false },
    );

    fireEvent.press(screen.getByTestId("my-budgets-add-another"));
    expect(onAddAnother).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith(
      VexoEvents.CREATE_TRIP_FROM_PROFILE_PRESSED,
    );
  });
});
