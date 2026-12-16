/**
 * Pure helpers for pulling an atlas out of a GUI component: identifying graphics, grouping identical ones and naming sprites.
 * @packageDocumentation
 */

import { resolveFigmaNodeId } from "utilities/figma";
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
  cornerRadius?: number | symbol,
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
 * any visible non-solid fill (image, gradient, ...), a visible stroke, a visible effect, or rounded corners on a visible fill (Defold boxes are square).
 * @param visuals - The layer's fills, strokes, stroke weight and effects.
 * @returns True if the visuals need a sprite, otherwise false.
 */
export function hasNonPlainVisuals(visuals: LayerVisualsData): boolean {
  const { fills, strokes, strokeWeight, effects, cornerRadius = 0 } = visuals;
  const visibleFills = Array.isArray(fills) ? fills.filter(isPaintVisible) : [];
  const hasMixedFills = typeof fills === "symbol";
  const hasNonSolidFill = visibleFills.some(fill => fill.type !== "SOLID");
  const hasStrokeWeight = typeof strokeWeight === "symbol" || strokeWeight > 0;
  const hasVisibleStroke = hasStrokeWeight && strokes.some(isPaintVisible);
  const hasVisibleEffect = effects.some(effect => effect.visible);
  const isRounded = typeof cornerRadius === "symbol" || cornerRadius > 0;
  const hasRoundedFill = isRounded && visibleFills.length > 0;
  return hasMixedFills || hasNonSolidFill || hasVisibleStroke || hasVisibleEffect || hasRoundedFill;
}

/**
 * Describes the sprites copied from other atlases: moved, with their instance count, when instances were switched to the copies, otherwise copied.
 * @param movedSpriteCount - The number of sprites copied from other atlases.
 * @param movedInstanceCount - The number of instances switched to the copies.
 * @returns The detail, or an empty string if no sprite was copied.
 */
function formatCopiedSpritesDetail(movedSpriteCount: number, movedInstanceCount: number): string {
  let detail = "";
  if (movedSpriteCount && movedInstanceCount) {
    detail = `${movedSpriteCount} sprite(s) moved from other atlases (${movedInstanceCount} instance(s))`;
  } else if (movedSpriteCount) {
    detail = `${movedSpriteCount} sprite(s) copied from other atlases`;
  }
  return detail;
}

/**
 * Formats the result of pulling an atlas out of GUI components for a notification.
 * @param counts - The numbers of sprites created, graphics replaced, and layers skipped or failed.
 * @returns The notification message.
 */
export function formatAtlasExtractionMessage(counts: AtlasExtractionCounts): string {
  const { spriteCount, replacedCount, movedSpriteCount, movedInstanceCount, skippedInstanceCount, skippedMaskedCount, failedCount } = counts;
  const details = [
    `${spriteCount} sprite(s)`,
    replacedCount ? `${replacedCount} graphic(s) replaced` : "",
    formatCopiedSpritesDetail(movedSpriteCount, movedInstanceCount),
  ].filter(detail => !!detail);
  const notes = [
    skippedInstanceCount ? `${skippedInstanceCount} component instance(s) skipped` : "",
    skippedMaskedCount ? `${skippedMaskedCount} masked layer(s) skipped` : "",
    failedCount ? `${failedCount} layer(s) could not be replaced` : "",
  ].filter(note => !!note);
  const summary = spriteCount ? `Atlas pulled out: ${details.join(", ")}` : "No graphics or sprites to pull out";
  return notes.length ? `${summary}. ${notes.join(", ")}` : summary;
}

/**
 * Resolves the name of a sprite instance moved to a sprite of the new atlas: an instance named after its old sprite takes the new sprite name
 * (keeping the skip prefix), an instance renamed by hand keeps its name.
 * @param instanceName - The current name of the sprite instance.
 * @param previousSpriteName - The name of the sprite it used.
 * @param spriteName - The name of the sprite it uses now.
 * @param skipPrefix - The prefix that leaves layers out of exports.
 * @returns The instance name.
 */
export function resolveMovedInstanceName(instanceName: string, previousSpriteName: string, spriteName: string, skipPrefix: string): string {
  const isSkipped = !!skipPrefix && instanceName.startsWith(skipPrefix);
  const prefix = isSkipped ? skipPrefix : "";
  const baseName = instanceName.slice(prefix.length);
  return baseName === previousSpriteName ? `${prefix}${spriteName}` : instanceName;
}

/**
 * Keeps only the texture entries of the given atlases; dynamic atlases (slices, text sprites) are always kept.
 * Used by the generated-atlas export, so the GUI references no atlas but the generated one.
 * @param textures - The texture resource data.
 * @param atlasIds - The ids of the atlases to keep, or undefined to keep every atlas.
 * @returns The kept texture resource data.
 */
export function keepTextureAtlases(textures: TextureResourceData, atlasIds?: FigmaNodeId[]): TextureResourceData {
  const entries = Object.entries(textures);
  const keptEntries = atlasIds ? entries.filter(([ , texture ]) => !("id" in texture) || atlasIds.includes(texture.id)) : entries;
  return Object.fromEntries(keptEntries);
}

/**
 * Keeps only the given atlas layers; dynamic atlases (slices, text sprites) are always kept.
 * @param atlases - The atlas layers.
 * @param atlasIds - The ids of the atlases to keep, or undefined to keep every atlas.
 * @returns The kept atlas layers.
 */
export function keepAtlasLayers(atlases: AtlasLayer[], atlasIds?: FigmaNodeId[]): AtlasLayer[] {
  return atlasIds ? atlases.filter(atlas => isAtlasLayerKept(atlas, atlasIds)) : atlases;
}

/**
 * Checks whether the atlas layer is kept: dynamic atlases always are, static ones when their id is listed.
 * @param atlas - The atlas layer.
 * @param atlasIds - The ids of the atlases to keep.
 * @returns True if the atlas layer is kept.
 */
function isAtlasLayerKept(atlas: AtlasLayer, atlasIds: FigmaNodeId[]): boolean {
  if ("id" in atlas) {
    const atlasId = resolveFigmaNodeId(atlas);
    return atlasIds.includes(atlasId);
  }
  return true;
}
