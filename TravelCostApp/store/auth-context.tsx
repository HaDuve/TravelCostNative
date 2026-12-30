/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-empty-function */

import React from "react";
import { createContext, useEffect, useState } from "react";
import { setAxiosAccessToken } from "../util/axios-config";
import { getValidIdToken, testFirebaseAuth } from "../util/firebase-auth";
import { clearLastFetchTimestamp } from "../util/last-fetch-timestamp";

import { i18n } from "../i18n/i18n";

import PropTypes from "prop-types";
import {
  secureStoreGetItem,
  secureStoreRemoveItem,
  secureStoreSetItem,
} from "./secure-storage";
import safeLogError from "../util/error";
import { setAuthLostHandler } from "../util/auth-failure";

export const AuthContext = createContext({
  uid: "",
  token: "",
  isAuthenticated: false,
  authenticate: async (token) => {},
  logout: (tripid?: string) => {},
  setUserID: async (uid) => {},
});

function AuthContextProvider({ children }) {
  const [authToken, setAuthToken] = useState("");
  const [uidString, setuidString] = useState("");

  useEffect(() => {
    async function loadUID() {
      const uid = await secureStoreGetItem("uid");
      setuidString(uid);
    }
    loadUID();
  }, []);

  // No valid token and no stored credentials: show the login screen
  useEffect(() => {
    setAuthLostHandler(() => setAuthToken(null));
    return () => setAuthLostHandler(null);
  }, []);

  // Initialize authentication on app startup
  useEffect(() => {
    async function initializeAuth() {
      try {
        const validToken = await getValidIdToken();
        if (validToken) {
          setAuthToken(validToken);
          setAxiosAccessToken(validToken);
        }
      } catch (error) {
        console.error("[AUTH-CONTEXT] Auth initialization error:", error);
      }
    }
    initializeAuth();
  }, []);

  async function authenticate(token) {
    // The token is already stored by the login function via storeAuthData
    // Just set the local state and test the authentication
    setAuthToken(token);
    setAxiosAccessToken(token);

    // Test the authentication to ensure it's working
    try {
      const authTest = await testFirebaseAuth();
      if (authTest.success) {
      } else {
        console.warn(
          "[AUTH-CONTEXT] Authentication test failed:",
          authTest.error
        );
      }
    } catch (error) {
      console.error("[AUTH-CONTEXT] Authentication test error:", error);
    }
  }

  function logout(tripid?: string) {
    setAuthToken(null);
    if (tripid) {
      clearLastFetchTimestamp(tripid);
    }
  }

  async function setUserID(uid) {
    setuidString(uid);
    await secureStoreSetItem("uid", uid);
  }

  const value = {
    uid: uidString,
    token: authToken,
    isAuthenticated: !!authToken,
    authenticate: authenticate,
    logout: logout,
    setUserID: setUserID,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContextProvider;

AuthContextProvider.propTypes = {
  children: PropTypes.node,
};
