import { getMMKVObject, setMMKVObject } from "../store/mmkv";
import { MMKV_KEYS } from "../store/mmkv-keys";

/** Expenses someone adds on this device before the Premium page introduces itself, once. */
export const EXPENSES_BEFORE_OFFER = 3;

type OfferState = { added: number; isShown: boolean };

function read(): OfferState {
  return (
    getMMKVObject(MMKV_KEYS.FIRST_EXPENSES_OFFER) ?? {
      added: 0,
      isShown: false,
    }
  );
}

export function countAddedExpense() {
  const state = read();
  if (state.isShown || state.added >= EXPENSES_BEFORE_OFFER) return;
  setMMKVObject(MMKV_KEYS.FIRST_EXPENSES_OFFER, {
    ...state,
    added: state.added + 1,
  });
}

export function isFirstExpensesOfferDue(): boolean {
  const { added, isShown } = read();
  return !isShown && added >= EXPENSES_BEFORE_OFFER;
}

export function markFirstExpensesOfferShown() {
  setMMKVObject(MMKV_KEYS.FIRST_EXPENSES_OFFER, { ...read(), isShown: true });
}
