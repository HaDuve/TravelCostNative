type StackState = { routes?: { key: string }[] };

type SheetNavigation = {
  getState?: () => StackState | undefined;
};

/**
 * How a sheet is left when it can be opened from a tab and from another
 * sheet: with the X when it is the first one above the tabs, with the chevron
 * when it went one step further from a sheet that is still below it.
 *
 * `otherwise` is the answer where the stack cannot be read.
 */
export function sheetLeading(
  navigation: SheetNavigation | null | undefined,
  routeKey: string | undefined,
  otherwise: "close" | "back",
): "close" | "back" {
  const routes = navigation?.getState?.()?.routes;
  if (!routes || !routeKey) return otherwise;
  const depth = routes.findIndex((route) => route.key === routeKey);
  if (depth === -1) return otherwise;
  // routes[0] is the screen with the tabs
  return depth > 1 ? "back" : "close";
}
