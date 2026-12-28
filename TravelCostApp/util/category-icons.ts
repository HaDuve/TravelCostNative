/** Deduplicate icon names while preserving first-seen order. */
export function uniqueCategoryIcons(icons: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const icon of icons) {
    if (seen.has(icon)) {
      continue;
    }
    seen.add(icon);
    result.push(icon);
  }
  return result;
}

/** Readable label for category icon accessibility (e.g. cafe-outline → Cafe). */
export function formatCategoryIconLabel(iconName: string): string {
  return iconName
    .replace(/-outline$/i, "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** Grouped by topic, most used first, so the grid can be scanned. */
const RAW_CATEGORY_ICON_CHOICES = [
  // Food and drink
  "fast-food-outline",
  "restaurant-outline",
  "pizza-outline",
  "nutrition-outline",
  "fish-outline",
  "egg-outline",
  "ice-cream-outline",
  "cafe-outline",
  "beer-outline",
  "wine-outline",
  "pint-outline",
  // Getting around
  "airplane-outline",
  "train-outline",
  "subway-outline",
  "bus-outline",
  "car-outline",
  "car-sport-outline",
  "boat-outline",
  "bicycle-outline",
  "walk-outline",
  "footsteps-outline",
  "rocket-outline",
  "speedometer-outline",
  // Staying
  "bed-outline",
  "home-outline",
  "key-outline",
  "business-outline",
  "location-outline",
  "pin-outline",
  "compass-outline",
  "trail-sign-outline",
  "flag-outline",
  "globe-outline",
  "earth-outline",
  "planet-outline",
  // Shopping
  "cart-outline",
  "basket-outline",
  "bag-outline",
  "storefront-outline",
  "pricetag-outline",
  "pricetags-outline",
  "gift-outline",
  "shirt-outline",
  "glasses-outline",
  "watch-outline",
  "diamond-outline",
  // Going out and hobbies
  "ticket-outline",
  "film-outline",
  "musical-notes-outline",
  "musical-note-outline",
  "headset-outline",
  "mic-outline",
  "radio-outline",
  "tv-outline",
  "game-controller-outline",
  "dice-outline",
  "extension-puzzle-outline",
  "balloon-outline",
  "camera-outline",
  "videocam-outline",
  "color-palette-outline",
  "brush-outline",
  "book-outline",
  "library-outline",
  "newspaper-outline",
  "journal-outline",
  // Sport and outdoors
  "barbell-outline",
  "fitness-outline",
  "football-outline",
  "american-football-outline",
  "basketball-outline",
  "baseball-outline",
  "tennisball-outline",
  "golf-outline",
  "trophy-outline",
  "ribbon-outline",
  "leaf-outline",
  "flower-outline",
  "rose-outline",
  "paw-outline",
  "flame-outline",
  "water-outline",
  "umbrella-outline",
  "sunny-outline",
  "partly-sunny-outline",
  "moon-outline",
  "snow-outline",
  "rainy-outline",
  "cloud-outline",
  "cloudy-outline",
  "thunderstorm-outline",
  "thermometer-outline",
  "telescope-outline",
  // Health and body
  "medical-outline",
  "medkit-outline",
  "bandage-outline",
  "pulse-outline",
  "heart-outline",
  "accessibility-outline",
  "cut-outline",
  "happy-outline",
  // Money, work and paperwork
  "wallet-outline",
  "cash-outline",
  "card-outline",
  "receipt-outline",
  "calculator-outline",
  "scale-outline",
  "pie-chart-outline",
  "podium-outline",
  "briefcase-outline",
  "laptop-outline",
  "desktop-outline",
  "school-outline",
  "easel-outline",
  "document-outline",
  "id-card-outline",
  "shield-checkmark-outline",
  "lock-closed-outline",
  // Services and the rest
  "wifi-outline",
  "call-outline",
  "mail-outline",
  "chatbubbles-outline",
  "people-outline",
  "person-outline",
  "hammer-outline",
  "construct-outline",
  "build-outline",
  "bulb-outline",
  "flash-outline",
  "cube-outline",
  "time-outline",
  "stopwatch-outline",
  "thumbs-up-outline",
  "list-outline",
  "eye-outline",
  "search-outline",
  "volume-high-outline",
  "battery-dead-outline",
];

/** Duplicate-free icon names for the Manage categories picker. */
export const CATEGORY_ICON_CHOICES = uniqueCategoryIcons(
  RAW_CATEGORY_ICON_CHOICES
);
