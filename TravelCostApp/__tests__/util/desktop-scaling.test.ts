import type { ScaledSize } from "react-native";

type Scaling = typeof import("../../util/scalingUtil");

/** The helpers read the window when called, so `read` runs inside the mocked modules. */
function inWindow<T>(
  width: number,
  height: number,
  deviceType: number,
  read: (scaling: Scaling) => T
): T {
  let result: T;
  jest.isolateModules(() => {
    jest.doMock("expo-device", () => ({
      DeviceType: { UNKNOWN: 0, PHONE: 1, TABLET: 2, DESKTOP: 3, TV: 4 },
      deviceType,
    }));
    const { Dimensions } = require("react-native");
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width, height, scale: 2, fontScale: 1 } as ScaledSize);
    result = read(require("../../util/scalingUtil"));
  });
  return result;
}

const size20 = ({ dynamicScale }: Scaling) => dynamicScale(20);

const TABLET = 2;
const DESKTOP = 3;

describe("legacy scaling on desktop windows", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.dontMock("expo-device");
  });

  it("returns the same size for every Mac window", () => {
    const sizes = [
      [700, 600],
      [1024, 768],
      [1512, 945],
      [2560, 1440],
    ].map(([width, height]) =>
      inWindow(width, height, DESKTOP, ({ dynamicScale, constantScale }) => [
        dynamicScale(20),
        dynamicScale(20, true),
        dynamicScale(20, false, 0.5),
        constantScale(20),
      ])
    );

    expect(new Set(sizes.map((size) => JSON.stringify(size))).size).toBe(1);
    expect(sizes[0][0]).toBeCloseTo(23);
    expect(sizes[0][2]).toBeCloseTo(22);
  });

  it("uses the same sizes on a 13 inch iPad in landscape", () => {
    const mac = inWindow(1512, 945, DESKTOP, size20);
    expect(inWindow(1376, 1032, TABLET, size20)).toBe(mac);
  });

  it("keeps them when a 13 inch iPad starts in portrait and is rotated later", () => {
    expect(inWindow(1032, 1376, TABLET, size20)).toBe(
      inWindow(1376, 1032, TABLET, size20)
    );
  });

  it("keeps growing with the screen on smaller iPads", () => {
    const small = inWindow(744, 1133, TABLET, size20);
    const large = inWindow(834, 1194, TABLET, size20);
    expect(large).toBeGreaterThan(small);
  });
});
