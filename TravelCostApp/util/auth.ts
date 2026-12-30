import axios from "axios";
import {
  secureStoreGetItem,
  secureStoreSetItem,
} from "../store/secure-storage";
import {
  getValidIdToken,
  isDefinitiveCredentialRejection,
  storeAuthData,
} from "./firebase-auth";
import safeLogError from "./error";

const API_KEY = "AIzaSyAPXaokb5pgZ286Ih-ty8ZERoc8nubf1TE";
const SIGN_UP = "signUp";
const SIGN_IN = "signInWithPassword";
const DELETE = "delete";

function accountsUrl(mode: string) {
  return `https://identitytoolkit.googleapis.com/v1/accounts:${mode}?key=${API_KEY}`;
}

interface FirebaseAuthResponse {
  idToken: string;
  refreshToken: string;
  expiresIn: string;
  localId: string;
}

async function authenticate(mode: string, email: string, password: string) {
  const response = await axios.post(accountsUrl(mode), {
    email: email,
    password: password,
    returnSecureToken: true,
  });

  // Store email and password in secure storage
  await secureStoreSetItem("ENCM", email);
  await secureStoreSetItem("ENCP", password);

  // Store complete auth data including refresh token
  const authData: FirebaseAuthResponse = {
    idToken: response.data.idToken,
    refreshToken: response.data.refreshToken,
    expiresIn: response.data.expiresIn,
    localId: response.data.localId,
  };

  await storeAuthData(authData);

  const token: string = response.data.idToken;
  const uid: string = response.data.localId;
  return { token, uid };
}

export function createUser(email: string, password: string) {
  return authenticate(SIGN_UP, email, password);
}

export async function login(email: string, password: string) {
  return authenticate(SIGN_IN, email, password);
}

export type DeleteAccountResult = "deleted" | "loginAgain" | "failed";

/**
 * Deletes the signed-in account. Firebase only accepts a fresh sign-in for
 * this, so the stored credentials sign in once more, just for the request.
 */
export async function deleteAccount(): Promise<DeleteAccountResult> {
  try {
    const email = await secureStoreGetItem("ENCM");
    const password = await secureStoreGetItem("ENCP");
    let idToken: string | null;
    if (email && password) {
      const signedIn = await axios.post(accountsUrl(SIGN_IN), {
        email,
        password,
        returnSecureToken: true,
      });
      idToken = signedIn.data.idToken;
    } else {
      idToken = await getValidIdToken();
    }
    if (!idToken) return "loginAgain";
    await axios.post(accountsUrl(DELETE), { idToken });
    return "deleted";
  } catch (error) {
    safeLogError(error);
    return isDefinitiveCredentialRejection(error) ? "loginAgain" : "failed";
  }
}
