import * as React from "react";
import { render } from "@testing-library/react-native";
import Toast from "react-native-toast-message";

jest.mock("react-native-toast-message", () => {
  const host = jest.fn(() => null);
  return {
    __esModule: true,
    default: Object.assign(host, { show: jest.fn(), hide: jest.fn() }),
  };
});

import { TAB_BAR_HEIGHT } from "../../components/layout/AppTabBar";
import ToastComponent, {
  BOTTOM_OFFSET,
} from "../../components/UI/ToastComponent";
import { LayoutContext } from "../../store/layout-context";
import { layoutFor } from "../../util/layout";

const host = Toast as unknown as jest.Mock;

function hostPropsAt(width: number, height: number, isMac = false) {
  host.mockClear();
  render(
    <LayoutContext.Provider value={layoutFor({ width, height }, isMac)}>
      <ToastComponent />
    </LayoutContext.Provider>,
  );
  return host.mock.calls[0][0] as {
    position: string;
    bottomOffset: number;
    topOffset: number;
  };
}

describe("where toasts show", () => {
  it.each([
    ["a phone", 390, 844],
    ["an iPad", 820, 1180],
    ["an iPad on its side", 1180, 820],
  ])(
    "stands above the tab bar and the add button on %s",
    (_name, width, height) => {
      const props = hostPropsAt(width, height);

      expect(props.position).toBe("bottom");
      expect(props.bottomOffset).toBe(BOTTOM_OFFSET);
      expect(props.bottomOffset).toBeGreaterThan(TAB_BAR_HEIGHT);
    },
  );

  it("sits near the bottom of a desktop window, where no tab bar is in the way", () => {
    const props = hostPropsAt(1512, 945, true);

    expect(props.position).toBe("bottom");
    expect(props.bottomOffset).toBe(24);
  });

  it("keeps banners just below the top on every device", () => {
    expect(hostPropsAt(390, 844).topOffset).toBe(10);
    expect(hostPropsAt(1512, 945, true).topOffset).toBe(10);
  });
});
