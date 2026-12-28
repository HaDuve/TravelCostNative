const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

/**
 * Apps that target Android 16 (API 36) get predictive back, and Android stops
 * calling `onBackPressed`. React Native 0.79 only listens to `onBackPressed`,
 * so the back button would leave the app instead of going back one screen.
 * Remove this once React Native is 0.81 or newer (Expo SDK 54+).
 */
module.exports = function withLegacyAndroidBack(config) {
  return withAndroidManifest(config, (modConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      modConfig.modResults
    );
    application.$["android:enableOnBackInvokedCallback"] = "false";
    return modConfig;
  });
};
