/**
 * Pure helpers for pulling an atlas out of a GUI component: identifying graphics, grouping identical ones and naming sprites.
 * @packageDocumentation
 */

import { sanitizeSpriteName } from "utilities/spriteSettings";

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const DEFAULT_SPRITE_NAME = "sprite";
const DEFAULT_ATLAS_NAME = "atlas";
const WHITESPACE = /\s+/g;

type LayerVisualsData = {
  fills: readonly Paint[] | symbol,
  strokes: readonly Paint[],
  strokeWeight: number | symbol,
  effects: readonly Effect[],
}

/**
 * Hashes bytes with 32-bit FNV-1a.
 * @param bytes - The bytes to hash.
 * @returns The hash as an 8-character hexadecimal string.
 */
export function hashBytes(bytes: Uint8Array): string {
  let hash = FNV_OFFSET_BASIS;
  for (let index = 0; index < bytes.length; index++) {
    hash ^= bytes[index];
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Creates the key identical graphics share: their rendered size and the hash of their rendered image.
 * @param width - The rendered width.
 * @param height - The rendered height.
 * @param imageHash - The hash of the rendered image.
 * @returns The graphic key.
 */
export function createGraphicKey(width: number, height: number, imageHash: string): string {
  return `${width}x${height}:${imageHash}`;
}

/**
 * Groups items by key, keeping the order in which keys first appear and the order of items within a group.
 * @param items - The items to group.
 * @param resolveKey - Resolves the key of an item.
 * @returns The groups of items.
 */
export function groupByKey<TItem>(items: TItem[], resolveKey: (item: TItem) => string): TItem[][] {
  const groups = new Map<string, TItem[]>();
  items.forEach(item => {
    const key = resolveKey(item);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  });
  return [ ...groups.values() ];
}

/**
 * Converts a layer name to a sprite base name: no variant separators, whitespace replaced with underscores.
 * @param layerName - The layer name.
 * @returns The sprite base name, or a default name when nothing is left.
 */
export function convertLayerNameToSpriteName(layerName: string): string {
  const sanitizedName = sanitizeSpriteName(layerName);
  const spriteName = sanitizedName.replace(WHITESPACE, "_");
  return spriteName || DEFAULT_SPRITE_NAME;
}

/**
 * Makes names unique by appending `_1`, `_2`, ... to repeated or already taken names.
 * @param names - The names to make unique, in order.
 * @param takenNames - Names that are already in use.
 * @returns The unique names, in the same order.
 */
export function resolveUniqueNames(names: string[], takenNames: string[] = []): string[] {
  const usedNames = new Set(takenNames);
  return names.map(name => {
    let uniqueName = name;
    let index = 1;
    while (usedNames.has(uniqueName)) {
      uniqueName = `${name}_${index}`;
      index += 1;
    }
    usedNames.add(uniqueName);
    return uniqueName;
  });
}

/**
 * Resolves the name of the pulled-out atlas: the GUI component name when there is a single one.
 * @param rootNames - The names of the GUI components the atlas is pulled out of.
 * @returns The atlas name.
 */
export function resolvePulledAtlasName(rootNames: string[]): string {
  const [ rootName ] = rootNames;
  const atlasName = rootNames.length === 1 ? convertLayerNameToSpriteName(rootName) : DEFAULT_ATLAS_NAME;
  return atlasName === DEFAULT_SPRITE_NAME ? DEFAULT_ATLAS_NAME : atlasName;
}

/**
 * Determines whether the paint is shown.
 * @param paint - The paint to check.
 * @returns True if the paint is visible and not fully transparent, otherwise false.
 */
function isPaintVisible(paint: Paint): boolean {
  return paint.visible !== false && paint.opacity !== 0;
}

/**
 * Determines whether the layer's own visuals cannot be exported as a plain GUI box:
 * any visible non-solid fill (image, gradient, ...), a visible stroke or a visible effect.
 * @param visuals - The layer's fills, strokes, stroke weight and effects.
 * @returns True if the visuals need a sprite, otherwise false.
 */
export function hasNonPlainVisuals(visuals: LayerVisualsData): boolean {
  const { fills, strokes, strokeWeight, effects } = visuals;
  const visibleFills = Array.isArray(fills) ? fills.filter(isPaintVisible) : [];
  const hasMixedFills = typeof fills === "symbol";
  const hasNonSolidFill = visibleFills.some(fill => fill.type !== "SOLID");
  const hasStrokeWeight = typeof strokeWeight === "symbol" || strokeWeight > 0;
  const hasVisibleStroke = hasStrokeWeight && strokes.some(isPaintVisible);
  const hasVisibleEffect = effects.some(effect => effect.visible);
  return hasMixedFills || hasNonSolidFill || hasVisibleStroke || hasVisibleEffect;
}

/**
 * Formats the result of pulling an atlas out of GUI components for a notification.
 * @param counts - The numbers of sprites created, graphics replaced, and layers skipped or failed.
 * @returns The notification message.
 */
export function formatAtlasExtractionMessage(counts: AtlasExtractionCounts): string {
  const { spriteCount, replacedCount, skippedInstanceCount, skippedMaskedCount, failedCount } = counts;
  const notes = [
    skippedInstanceCount ? `${skippedInstanceCount} component instance(s) skipped` : "",
    skippedMaskedCount ? `${skippedMaskedCount} masked layer(s) skipped` : "",
    failedCount ? `${failedCount} graphic(s) could not be replaced` : "",
  ].filter(note => !!note);
  const summary = spriteCount ? `Atlas pulled out: ${spriteCount} sprite(s), ${replacedCount} graphic(s) replaced` : "No graphics to pull out";
  return notes.length ? `${summary}. ${notes.join(", ")}` : summary;
}

/**
 * Resolves the name of the atlas generated on the fly for an export, kept apart from atlases already in the document.
 * @param rootNames - The names of the exported GUI components and game objects.
 * @returns The generated atlas name.
 */
export function resolveGeneratedAtlasName(rootNames: string[]): string {
  const atlasName = resolvePulledAtlasName(rootNames);
  return `${atlasName}_generated`;
}
