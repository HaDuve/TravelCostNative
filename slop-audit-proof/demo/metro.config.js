const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const c = getDefaultConfig(__dirname);
c.resolver.sourceExts.push("mjs");
c.resolver.assetExts.push("cjs");
c.resolver.unstable_enablePackageExports = false;
const map = { "react-native-mmkv": "mmkv", "expo-secure-store": "secure", "react-native-purchases": "purchases", "@react-native-community/netinfo": "netinfo", "react-native-offline": "offline", "vexo-analytics": "noop", "react-native-version-check-expo": "noop", "expo-notifications": "noop", "expo-updates": "updates", "expo-store-review": "noop" };
c.resolver.resolveRequest = (ctx, name, platform) => map[name] ? { type: "sourceFile", filePath: path.join(__dirname, "shims", map[name] + ".js") } : ctx.resolveRequest(ctx, name, platform);
module.exports = c;
