/** Country-neutral on purpose: the store opens in the invited User's region. */
export const INVITE_APP_STORE_URL = "https://apps.apple.com/app/id6446042796";

/** Trip ids are Firebase push ids: "-" plus 19 more of these characters. */
const PUSH_ID_LENGTH = 20;
const CODE_CHARACTERS = /^[A-Za-z0-9_-]+$/;

const isPushId = (word: string) =>
  word.length === PUSH_ID_LENGTH && word.startsWith("-");

/**
 * Reads the invite code out of whatever the invited User pasted: the code
 * alone, a join link, an older App Store invite link or the whole message.
 * Returns null when there is no code in it.
 */
export function parseInviteTripId(text: string | null | undefined): string {
  const pasted = text?.trim();
  if (!pasted) return null;

  const fromLink = /(?:[?&]trip=|\/join\/)([A-Za-z0-9_-]+)/.exec(pasted);
  if (fromLink) return fromLink[1];

  // The code ends the message, so the last one wins.
  const pushId = pasted.split(/[^A-Za-z0-9_-]+/).filter(isPushId).at(-1);
  if (pushId) return pushId;

  return CODE_CHARACTERS.test(pasted) ? pasted : null;
}
