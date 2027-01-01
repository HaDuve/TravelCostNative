import { Colors, Radius, TOUCH_TARGET } from "../constants/theme";
import type { LayoutViewport } from "../util/layout";
import { MODAL_MAX_WIDTH } from "../util/modal-frame-layout";

/** Shared look of every in-app modal, picker sheet and overlay card. */
export const ModalTokens = {
  scrim: Colors.scrim,
  cardRadius: Radius.xl,
  /** Gap between the card and the screen edge on phones. */
  screenMargin: 16,
  textMaxWidth: 420,
  listMaxWidth: MODAL_MAX_WIDTH,
  maxHeightRatio: 0.85,
  touchTarget: TOUCH_TARGET,
  /** The X sits in a round well of this size, inside the 44 point target. */
  closeWellSize: 32,
  closeIconSize: 20,
} as const;

export type ModalSize = "text" | "list";

/**
 * Pixel size of a modal card. Percentages have nothing to resolve against
 * inside a transparent Modal, so lists and long text would overflow.
 */
export function modalCardSize(
  { width, height }: LayoutViewport,
  size: ModalSize = "text",
) {
  return {
    width: Math.min(
      width - ModalTokens.screenMargin * 2,
      size === "list" ? ModalTokens.listMaxWidth : ModalTokens.textMaxWidth,
    ),
    maxHeight: Math.round(height * ModalTokens.maxHeightRatio),
  };
}
