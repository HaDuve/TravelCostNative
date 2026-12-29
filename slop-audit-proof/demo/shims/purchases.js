const premium = () => !!globalThis.__premium;
const info = () => ({ entitlements: { active: premium() ? { Premium: {} } : {}, all: {} }, activeSubscriptions: [], allPurchasedProductIdentifiers: [] });
const pkg = (id, type, title, price, priceString) => ({ identifier: id, packageType: type, product: { identifier: id, title, description: title, price, priceString, currencyCode: "EUR" } });
const P = {
  LOG_LEVEL: { ERROR: "ERROR" }, configure() {}, setLogLevel() {}, collectDeviceIdentifiers: async () => {},
  getCustomerInfo: async () => info(), addCustomerInfoUpdateListener() {}, removeCustomerInfoUpdateListener() {},
  getOfferings: async () => { const a = [pkg("$rc_lifetime","LIFETIME","Lifetime",49.99,"€49.99"), pkg("$rc_annual","ANNUAL","Yearly",19.99,"€19.99"), pkg("$rc_monthly","MONTHLY","Monthly",2.99,"€2.99")]; return { current: { identifier: "default", availablePackages: a, lifetime: a[0], annual: a[1], monthly: a[2] }, all: {} }; },
  logIn: async () => ({ customerInfo: info() }), logOut: async () => info(), setEmail: async () => {}, setDisplayName: async () => {}, restorePurchases: async () => info(), purchasePackage: async () => ({ customerInfo: info() }), getAppUserID: async () => "u1", isAnonymous: async () => false,
};
export default P; export const PACKAGE_TYPE = { ANNUAL: "ANNUAL", MONTHLY: "MONTHLY", LIFETIME: "LIFETIME" }; export const LOG_LEVEL = P.LOG_LEVEL; export const PURCHASES_ERROR_CODE = {};
