import { isRunningOnMac } from "./device";

export type LayoutBreakpoint = "narrow" | "medium" | "wide";
export type LayoutOrientation = "portrait" | "landscape";
export type LayoutSpaceToken = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type LayoutViewport = {
  width: number;
  height: number;
};

/** Leaves about 36pt beside the content on a 13" iPad in portrait; smaller iPads fill the screen. */
export const CONTENT_MAX_WIDTH = 960;
export const CONTROL_MAX_WIDTH = 480;

/** Desktop layout: sidebar and two columns. Reached by a 13" iPad in landscape. */
export const DESKTOP_MIN_WIDTH = 1280;
/** A Mac window is worth the sidebar earlier, since it can be resized at will. */
export const MAC_DESKTOP_MIN_WIDTH = 1000;
/** Below this the second column would squeeze the Expense list. */
export const DESKTOP_TWO_COLUMN_MIN_WIDTH = 1180;
export const DESKTOP_CONTENT_MAX_WIDTH = 1440;
export const SIDEBAR_WIDTH = 248;

export type ControlWidthMode = "fill" | "hug";

export type LayoutProfile = {
  breakpoint: LayoutBreakpoint;
  orientation: LayoutOrientation;
  /** Sidebar instead of the tab bar. Always false on phones. */
  isDesktop: boolean;
  /** Room for a second column next to the Expense list. */
  hasSideColumn: boolean;
  /** iPad or Mac window. A phone on its side is as wide, but too low for roomy headers. */
  isLargeScreen: boolean;
  contentMaxWidth: number;
  controlMaxWidth: number;
  space: (token: LayoutSpaceToken) => number;
  type: (size: number) => number;
};

const NARROW_MEDIUM_SPACE_TOKENS: Record<LayoutSpaceToken, number> = {
  1: 8,
  2: 12,
  3: 16,
  4: 20,
  5: 24,
  6: 32,
  7: 48,
};

const WIDE_SPACE_TOKENS: Record<LayoutSpaceToken, number> = {
  1: 12,
  2: 16,
  3: 20,
  4: 24,
  5: 32,
  6: 40,
  7: 56,
};

/** macOS shows an iPad app at 77%, so 17pt here reads like the Mac's own 13pt. */
export const DESKTOP_TYPE_SCALE = 1.1;

const TYPE_SCALE_BY_BREAKPOINT: Record<LayoutBreakpoint, number> = {
  narrow: 1,
  medium: 1.05,
  wide: 1.2,
};

function breakpointFor(width: number): LayoutBreakpoint {
  if (width >= 768) {
    return "wide";
  }
  if (width >= 600) {
    return "medium";
  }
  return "narrow";
}

function isLargeViewport({ width, height }: LayoutViewport, isMac: boolean) {
  return breakpointFor(width) !== "narrow" && (isMac || height >= 600);
}

export function isDesktopWidth(width: number, isMac = isRunningOnMac) {
  return width >= (isMac ? MAC_DESKTOP_MIN_WIDTH : DESKTOP_MIN_WIDTH);
}

function orientationFor(viewport: LayoutViewport): LayoutOrientation {
  return viewport.width < viewport.height ? "portrait" : "landscape";
}

function spaceForBreakpoint(breakpoint: LayoutBreakpoint, token: LayoutSpaceToken) {
  const tokens =
    breakpoint === "wide" ? WIDE_SPACE_TOKENS : NARROW_MEDIUM_SPACE_TOKENS;
  return tokens[token];
}

function typeForBreakpoint(breakpoint: LayoutBreakpoint, size: number) {
  return Math.round(size * TYPE_SCALE_BY_BREAKPOINT[breakpoint]);
}

export function controlWidthStyle(
  layout: LayoutProfile,
  mode: ControlWidthMode = "fill"
) {
  const touchTarget = { minHeight: 44, minWidth: 44 };

  if (layout.breakpoint === "narrow") {
    if (mode === "hug") {
      return { alignSelf: "flex-start" as const, ...touchTarget };
    }
    return { alignSelf: "stretch" as const, width: "100%" as const, ...touchTarget };
  }

  if (mode === "hug") {
    return {
      alignSelf: "flex-start" as const,
      maxWidth: layout.controlMaxWidth,
      ...touchTarget,
    };
  }

  return {
    alignSelf: "center" as const,
    width: "100%" as const,
    maxWidth: layout.controlMaxWidth,
    ...touchTarget,
  };
}

export function layoutFor(
  viewport: LayoutViewport,
  isMac = isRunningOnMac
): LayoutProfile {
  const breakpoint = breakpointFor(viewport.width);
  const isDesktop = isDesktopWidth(viewport.width, isMac);

  return {
    breakpoint,
    orientation: orientationFor(viewport),
    isDesktop,
    hasSideColumn: isDesktop && viewport.width >= DESKTOP_TWO_COLUMN_MIN_WIDTH,
    isLargeScreen: isLargeViewport(viewport, isMac),
    contentMaxWidth: CONTENT_MAX_WIDTH,
    controlMaxWidth: CONTROL_MAX_WIDTH,
    space: (token) =>
      isDesktop
        ? NARROW_MEDIUM_SPACE_TOKENS[token]
        : spaceForBreakpoint(breakpoint, token),
    type: (size) =>
      isDesktop
        ? Math.round(size * DESKTOP_TYPE_SCALE)
        : typeForBreakpoint(breakpoint, size),
  };
}

/** Phone landscape only — ContentFrame on medium/wide is too narrow for chart + list side by side. */
export function usesLandscapeStatisticsRow(
  layout: LayoutProfile,
  isPortrait: boolean
): boolean {
  return !isPortrait && layout.breakpoint === "narrow";
}
