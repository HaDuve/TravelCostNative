import Purchases, { type PurchasesStoreProduct } from "react-native-purchases";

/**
 * Tips: voluntary, can be given again and again, unlock nothing.
 *
 * Consumable in-app purchases with exactly these ids in App Store Connect.
 * In RevenueCat they belong to no entitlement (that would unlock Premium for
 * good) and not to the current offering (the paywall lists all of it).
 */
export const TIPS = [
  {
    id: "com.budgetfornomads.app.tip.small",
    labelKey: "aboutMeTipSmall",
    icon: "cafe-outline",
  },
  {
    id: "com.budgetfornomads.app.tip.medium",
    labelKey: "aboutMeTipMedium",
    icon: "fast-food-outline",
  },
  {
    id: "com.budgetfornomads.app.tip.large",
    labelKey: "aboutMeTipLarge",
    icon: "bed-outline",
  },
] as const;

export type Tip = (typeof TIPS)[number] & { product: PurchasesStoreProduct };

/** The tips the App Store sells right now, small to large. Empty until Apple approved them. */
export async function fetchTips(): Promise<Tip[]> {
  const products = await Purchases.getProducts(TIPS.map(({ id }) => id));
  return TIPS.flatMap((tip) => {
    const product = products.find(({ identifier }) => identifier === tip.id);
    return product ? [{ ...tip, product }] : [];
  });
}

export type TipOutcome = "thanks" | "pending" | "cancelled";

/** Throws when the App Store did not confirm the tip. */
export async function giveTip(tip: Tip): Promise<TipOutcome> {
  try {
    await Purchases.purchaseStoreProduct(tip.product);
    return "thanks";
  } catch (error) {
    if (error?.userCancelled) return "cancelled";
    // Ask to Buy: a parent or guardian still has to approve it.
    if (error?.code === Purchases.PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
      return "pending";
    }
    throw error;
  }
}
