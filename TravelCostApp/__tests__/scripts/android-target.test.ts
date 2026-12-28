import appConfig from "../../app.config";

const withLegacyAndroidBack = require("../../plugins/withLegacyAndroidBack");

describe("Android 16 target", () => {
  it("targets the API level that Google Play requires", () => {
    const buildProperties = appConfig.expo.plugins.find(
      (plugin) => Array.isArray(plugin) && plugin[0] === "expo-build-properties"
    );

    expect(buildProperties?.[1]).toMatchObject({
      android: { compileSdkVersion: 36, targetSdkVersion: 36 },
    });
  });

  it("keeps the back button working on React Native 0.79", async () => {
    const config = withLegacyAndroidBack({ name: "Budget", slug: "budget" });
    const manifest = {
      manifest: { application: [{ $: { "android:name": ".MainApplication" } }] },
    };

    const result = await config.mods.android.manifest({
      ...config,
      modResults: manifest,
      modRequest: { nextMod: undefined },
    });

    expect(result.modResults.manifest.application[0].$).toMatchObject({
      "android:enableOnBackInvokedCallback": "false",
    });
  });
});
