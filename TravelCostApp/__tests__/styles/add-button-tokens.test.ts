import type { ScaledSize } from "react-native";

type Tokens = typeof import("../../styles/add-button-tokens");
type TabBar = typeof import("../../components/layout/AppTabBar");
type Toasts = typeof import("../../components/UI/ToastComponent");

type Geometry = {
  /** Bottom edge of a toast, measured from the bottom of the screen. */
  toastBottom: number;
  /** Top edge of the add button, measured from the bottom of the screen. */
  addButtonTop: number;
  addButtonSize: number;
};

/**
 * The sizes as the app computes them when it starts on that device: they
 * are fixed when the modules load.
 */
function geometryOn(width: number, height: number): Geometry {
  let geometry: Geometry;
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-var-requires */
    const { Dimensions } = require("react-native");
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width, height, scale: 2, fontScale: 1 } as ScaledSize);
    const tokens: Tokens = require("../../styles/add-button-tokens");
    const tabBar: TabBar = require("../../components/layout/AppTabBar");
    const toasts: Toasts = require("../../components/UI/ToastComponent");
    /* eslint-enable @typescript-eslint/no-var-requires */
    geometry = {
      toastBottom: toasts.BOTTOM_OFFSET,
      addButtonTop:
        tabBar.TAB_BAR_HEIGHT +
        tokens.ADD_BUTTON_BOTTOM +
        tokens.ADD_BUTTON_SIZE,
      addButtonSize: tokens.ADD_BUTTON_SIZE,
    };
  });
  return geometry;
}

describe("the add button and the toasts above it", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ["an iPhone", 390, 844],
    ["a small tablet", 600, 960],
    ["an iPad", 820, 1180],
    ["an iPad on its side", 1180, 820],
  ])("keeps a toast clear of the add button on %s", (_name, width, height) => {
    const { toastBottom, addButtonTop } = geometryOn(width, height);

    expect(toastBottom - addButtonTop).toBeCloseTo(10);
  });

  it("grows the add button on an iPad, and the toast moves up with it", () => {
    const phone = geometryOn(390, 844);
    const pad = geometryOn(820, 1180);

    expect(phone.addButtonSize).toBe(60);
    expect(pad.addButtonSize).toBe(72);
    expect(pad.toastBottom).toBeGreaterThan(phone.toastBottom);
  });

  it("keeps the add button a comfortable touch target on a small phone", () => {
    expect(geometryOn(320, 568).addButtonSize).toBeGreaterThanOrEqual(44);
  });
});
