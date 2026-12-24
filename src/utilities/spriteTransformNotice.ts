/**
 * Notification texts about sprites flipped or rotated on their atlas page.
 * A sprite component's own flip or rotation shows on the atlas page and in the export, never in its instances.
 * @packageDocumentation
 */

/**
 * Most sprite names listed in a notification.
 */
const MAX_LISTED_SPRITE_NAMES = 3;

/**
 * How long a notification with a warning stays, in milliseconds.
 */
const WARNING_NOTIFICATION_TIMEOUT = 10000;

/**
 * Collects the names of exported sprites that are flipped or rotated on their atlas page.
 * @param atlases - Exported atlases.
 * @returns Unique sprite names, in export order.
 */
export function collectTransformedSpriteNames(atlases: SerializedAtlasData[]): string[] {
  const images = atlases.flatMap(atlas => atlas.images);
  const transformedImages = images.filter(image => image.transformedOnAtlasPage);
  const names = transformedImages.map(image => image.name);
  const uniqueNames = new Set(names);
  return [ ...uniqueNames ];
}

/**
 * Lists sprite names, shortening a long list.
 * @param names - Sprite names.
 * @returns Listed names.
 */
function formatSpriteNameList(names: string[]): string {
  const listedNames = names.slice(0, MAX_LISTED_SPRITE_NAMES);
  const hiddenCount = names.length - listedNames.length;
  const listedText = listedNames.join(", ");
  return hiddenCount > 0 ? `${listedText} and ${hiddenCount} more` : listedText;
}

/**
 * Adds a warning about sprites flipped or rotated on their atlas page to an export message.
 * @param exportMessage - Export notification.
 * @param names - Names of such sprites.
 * @returns Notification text.
 */
export function formatTransformedSpritesWarning(exportMessage: string, names: string[]): string {
  const hasWarning = names.length > 0;
  const nameList = formatSpriteNameList(names);
  const warning = `. Flipped or rotated on the atlas page, unlike their instances: ${nameList}. Tidy Up Atlas fixes this`;
  return hasWarning ? `${exportMessage}${warning}` : exportMessage;
}

/**
 * Adds the number of straightened sprites to a tidy-up message.
 * @param message - Tidy-up notification.
 * @param straightenedCount - Number of sprites whose own flip or rotation was moved to their contents.
 * @returns Notification text.
 */
export function formatStraightenedSpritesMessage(message: string, straightenedCount: number): string {
  const noun = straightenedCount === 1 ? "sprite" : "sprites";
  const detail = `; flip or rotation moved into the contents of ${straightenedCount} ${noun}`;
  return straightenedCount > 0 ? `${message}${detail}` : message;
}

/**
 * Gets notification options: a warning stays longer.
 * @param names - Names of sprites flipped or rotated on their atlas page.
 * @returns Notification options.
 */
export function resolveTransformedSpritesNoticeOptions(names: string[]): NotificationOptions {
  return names.length > 0 ? { timeout: WARNING_NOTIFICATION_TIMEOUT } : {};
}
