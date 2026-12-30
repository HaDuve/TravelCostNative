import { controlWidthStyle, layoutFor, usesLandscapeStatisticsRow } from "../../util/layout";

describe("controlWidthStyle", () => {
  it("stretches fill controls full width on narrow viewports", () => {
    const layout = layoutFor({ width: 390, height: 844 });
    expect(controlWidthStyle(layout, "fill")).toEqual({
      alignSelf: "stretch",
      width: "100%",
      minHeight: 44,
      minWidth: 44,
    });
  });

  it("hugs back controls on narrow viewports without forcing full width", () => {
    const layout = layoutFor({ width: 390, height: 844 });
    expect(controlWidthStyle(layout, "hug")).toEqual({
      alignSelf: "flex-start",
      minHeight: 44,
      minWidth: 44,
    });
  });

  it("centers fill controls with a max width on wide viewports", () => {
    const layout = layoutFor({ width: 1024, height: 768 });
    expect(controlWidthStyle(layout, "fill")).toEqual({
      alignSelf: "center",
      width: "100%",
      maxWidth: 480,
      minHeight: 44,
      minWidth: 44,
    });
  });

  it("hugs back controls with a max width on wide viewports", () => {
    const layout = layoutFor({ width: 1024, height: 768 });
    expect(controlWidthStyle(layout, "hug")).toEqual({
      alignSelf: "flex-start",
      maxWidth: 480,
      minHeight: 44,
      minWidth: 44,
    });
  });
});

describe("layoutFor", () => {
  it("maps a phone viewport to a narrow profile with 960 content max width", () => {
    const layout = layoutFor({ width: 390, height: 844 });

    expect(layout.breakpoint).toBe("narrow");
    expect(layout.contentMaxWidth).toBe(960);
  });

  it("maps live window width to narrow, medium, and wide breakpoints", () => {
    expect(layoutFor({ width: 599, height: 800 }).breakpoint).toBe("narrow");
    expect(layoutFor({ width: 600, height: 800 }).breakpoint).toBe("medium");
    expect(layoutFor({ width: 767, height: 800 }).breakpoint).toBe("medium");
    expect(layoutFor({ width: 768, height: 800 }).breakpoint).toBe("wide");
  });

  it("includes orientation from live width and height", () => {
    expect(layoutFor({ width: 390, height: 844 }).orientation).toBe("portrait");
    expect(layoutFor({ width: 1024, height: 768 }).orientation).toBe("landscape");
  });

  it("returns fixed spacing tokens that do not scale with viewport width", () => {
    const narrowPhone = layoutFor({ width: 320, height: 568 });
    const narrowTablet = layoutFor({ width: 599, height: 800 });

    expect(narrowPhone.space(1)).toBe(8);
    expect(narrowPhone.space(4)).toBe(20);
    expect(narrowTablet.space(4)).toBe(20);
  });

  it("uses slightly looser spacing tokens on wide breakpoints only", () => {
    const narrow = layoutFor({ width: 390, height: 844 });
    const wide = layoutFor({ width: 1024, height: 768 });

    expect(narrow.space(3)).toBe(16);
    expect(wide.space(3)).toBe(20);
  });

  it("caps typography scale for fonts and icons without affecting spacing", () => {
    const narrow = layoutFor({ width: 390, height: 844 });
    const medium = layoutFor({ width: 700, height: 900 });
    const wide = layoutFor({ width: 1024, height: 768 });

    expect(narrow.type(20)).toBe(20);
    expect(medium.type(20)).toBe(21);
    expect(wide.type(20)).toBe(24);
    expect(wide.space(3)).not.toBe(wide.type(16));
  });
});

describe("usesLandscapeStatisticsRow", () => {
  it("allows side-by-side chart and list only on narrow phone landscape", () => {
    const narrowLandscape = layoutFor({ width: 580, height: 360 });
    const phoneLandscape = layoutFor({ width: 844, height: 390 });
    const tabletLandscape = layoutFor({ width: 1194, height: 834 });

    expect(usesLandscapeStatisticsRow(narrowLandscape, false)).toBe(true);
    expect(usesLandscapeStatisticsRow(phoneLandscape, false)).toBe(false);
    expect(usesLandscapeStatisticsRow(tabletLandscape, false)).toBe(false);
  });
});

describe("desktop layout", () => {
  it("starts at a 13 inch iPad in landscape and leaves smaller iPads alone", () => {
    expect(layoutFor({ width: 1376, height: 1032 }, false).isDesktop).toBe(true);
    expect(layoutFor({ width: 1366, height: 1024 }, false).isDesktop).toBe(true);
    expect(layoutFor({ width: 1032, height: 1376 }, false).isDesktop).toBe(false);
    expect(layoutFor({ width: 1210, height: 834 }, false).isDesktop).toBe(false);
    expect(layoutFor({ width: 390, height: 844 }, false).isDesktop).toBe(false);
  });

  it("starts in smaller windows on a Mac", () => {
    expect(layoutFor({ width: 1024, height: 768 }, true).isDesktop).toBe(true);
    expect(layoutFor({ width: 999, height: 768 }, true).isDesktop).toBe(false);
  });

  it("adds the second column only when the Expense list keeps enough room", () => {
    expect(layoutFor({ width: 1024, height: 768 }, true).hasSideColumn).toBe(false);
    expect(layoutFor({ width: 1180, height: 768 }, true).hasSideColumn).toBe(true);
    expect(layoutFor({ width: 1200, height: 834 }, false).hasSideColumn).toBe(false);
  });

  it("counts iPads and Mac windows as large screens, but no phone on its side", () => {
    expect(layoutFor({ width: 834, height: 1194 }, false).isLargeScreen).toBe(true);
    expect(layoutFor({ width: 1194, height: 834 }, false).isLargeScreen).toBe(true);
    expect(layoutFor({ width: 1200, height: 560 }, true).isLargeScreen).toBe(true);
    expect(layoutFor({ width: 390, height: 844 }, false).isLargeScreen).toBe(false);
    expect(layoutFor({ width: 932, height: 430 }, false).isLargeScreen).toBe(false);
  });

  it("uses compact spacing and type instead of the enlarged tablet sizes", () => {
    const desktop = layoutFor({ width: 1512, height: 945 }, true);
    const tablet = layoutFor({ width: 1194, height: 834 }, false);

    expect(desktop.breakpoint).toBe("wide");
    expect(desktop.space(3)).toBe(16);
    expect(desktop.type(16)).toBe(18);
    expect(tablet.space(3)).toBe(20);
    expect(tablet.type(16)).toBe(19);
  });
});
