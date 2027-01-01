/** A list this far from its top is far enough for a way back. */
export const SCROLL_TO_TOP_MIN_OFFSET = 300;

/** A move of the finger shorter than this is no change of mind. */
export const SCROLL_TO_TOP_TURN = 32;

export type ScrollToTopState = {
  /** The button is on the screen. */
  shown: boolean;
  /**
   * Where the list turned last: the deepest point reached while the button
   * is away, the highest point reached while it is shown.
   */
  turn: number;
};

export const SCROLL_TO_TOP_AT_REST: ScrollToTopState = {
  shown: false,
  turn: 0,
};

/**
 * The button that leads back to the top is for someone on the way back. It
 * comes when a list that is far from its top is moved up, and it leaves when
 * the list is moved down again or is back near its top. While the list is
 * read downwards, nothing lies over its rows.
 */
export function scrollToTopAfter(
  state: ScrollToTopState,
  offset: number,
): ScrollToTopState {
  if (offset <= SCROLL_TO_TOP_MIN_OFFSET) {
    return { shown: false, turn: offset };
  }
  if (state.shown) {
    if (offset > state.turn + SCROLL_TO_TOP_TURN) {
      return { shown: false, turn: offset };
    }
    return offset < state.turn ? { shown: true, turn: offset } : state;
  }
  if (offset < state.turn - SCROLL_TO_TOP_TURN) {
    return { shown: true, turn: offset };
  }
  return offset > state.turn ? { shown: false, turn: offset } : state;
}
