import type { LayoutViewport } from "../util/layout";
import { MODAL_MAX_WIDTH } from "../util/modal-frame-layout";

/** Shared look of every in-app modal, picker sheet and overlay card. */
export const ModalTokens = {
  scrim: "rgba(0, 0, 0, 0.5)",
  cardRadius: 20,
  /** Gap between the card and the screen edge on phones. */
  screenMargin: 16,
  textMaxWidth: 420,
  listMaxWidth: MODAL_MAX_WIDTH,
  maxHeightRatio: 0.85,
  touchTarget: 44,
  closeIconSize: 24,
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
