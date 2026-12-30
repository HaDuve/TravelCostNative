import React, { createContext, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { secureStoreGetItem, secureStoreSetItem } from "./secure-storage";
import safeLogError from "../util/error";
import { safelyParseJSON } from "../util/jsonParse";

export interface Settings {
  showFlags: boolean;
  showWhoPaid: boolean;
  alwaysShowAdvanced: boolean;
  skipCategoryScreen: boolean;
  showInternetSpeed: boolean;
  hideSpecialExpenses: boolean;
  disableNumberAnimations: boolean;
  trafficLightBudgetColors: boolean;
  askAiForGoodPrices: boolean;
}

export type SettingsContextType = {
  settings: Settings;
  /** Applies at once. Resolves to false, and takes it back, if it can't be stored. */
  updateSetting: <Key extends keyof Settings>(
    key: Key,
    value: Settings[Key]
  ) => Promise<boolean>;
};

const defaultSettings: Settings = {
  showFlags: true,
  showWhoPaid: true,
  alwaysShowAdvanced: false,
  skipCategoryScreen: false,
  showInternetSpeed: false,
  hideSpecialExpenses: false,
  disableNumberAnimations: false,
  trafficLightBudgetColors: true,
  askAiForGoodPrices: false,
};

export const SettingsContext = createContext<SettingsContextType>({
  settings: defaultSettings,
  updateSetting: async () => true,
});

export const SettingsProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  // Ahead of the render, so two quick changes build on each other.
  const latest = useRef(defaultSettings);
  const lastWrite = useRef<Promise<unknown>>(Promise.resolve());

  const apply = (next: Settings) => {
    latest.current = next;
    setSettings(next);
  };

  useEffect(() => {
    const loadSettings = async () => {
      const stored = await secureStoreGetItem("settings");
      const loaded = stored ? safelyParseJSON(stored) : null;
      if (loaded) apply({ ...defaultSettings, ...loaded });
    };
    loadSettings();
  }, []);

  const updateSetting: SettingsContextType["updateSetting"] = async (
    key,
    value
  ) => {
    const previous = latest.current[key];
    apply({ ...latest.current, [key]: value });
    // One write after the other: the last change is also the last one stored.
    const write = lastWrite.current.then(() =>
      secureStoreSetItem("settings", JSON.stringify(latest.current))
    );
    lastWrite.current = write.catch(() => undefined);
    try {
      await write;
      return true;
    } catch (error) {
      safeLogError(error);
      apply({ ...latest.current, [key]: previous });
      return false;
    }
  };

  const value = { settings, updateSetting };

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
};

SettingsProvider.propTypes = { children: PropTypes.node.isRequired };
