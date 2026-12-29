import { DeviceType, deviceType } from "expo-device";

/**
 * True for the iPad app running on a Mac with Apple silicon. iOS still reports
 * an iPad there (`Platform.isPad`), only expo-device tells the two apart.
 */
export const isRunningOnMac =
  deviceType != null && deviceType === DeviceType?.DESKTOP;
