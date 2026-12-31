import { sheetLeading } from "../../util/sheet-leading";

const stack = (...keys: string[]) => ({
  getState: () => ({ routes: keys.map((key) => ({ key })) }),
});

describe("how a sheet is left", () => {
  it("closes with the X when it is the first sheet above the tabs", () => {
    expect(sheetLeading(stack("home", "list"), "list", "back")).toBe("close");
  });

  it("goes back with the chevron when another sheet is below it", () => {
    expect(sheetLeading(stack("home", "charts", "list"), "list", "close")).toBe(
      "back",
    );
    expect(
      sheetLeading(stack("home", "summary", "charts", "list"), "list", "close"),
    ).toBe("back");
  });

  it("answers for its own place, not for the sheet on top", () => {
    expect(
      sheetLeading(stack("home", "charts", "list"), "charts", "back"),
    ).toBe("close");
  });

  it.each([
    ["without a navigation", undefined, "list"],
    ["without a state", {}, "list"],
    ["without a key", stack("home", "list"), undefined],
    ["with a key that is not in the stack", stack("home", "list"), "other"],
  ])("keeps what the screen says %s", (_name, navigation, key) => {
    expect(sheetLeading(navigation, key, "back")).toBe("back");
    expect(sheetLeading(navigation, key, "close")).toBe("close");
  });
});
