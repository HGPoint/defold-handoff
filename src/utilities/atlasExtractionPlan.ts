/**
 * Pure helpers for atlas pull-outs: graphic keys, grouping, naming and messages.
 * @packageDocumentation
 */

import { resolveFigmaNodeId } from "utilities/figma";
import { sanitizeSpriteName } from "utilities/spriteSettings";

/**
 * FNV-1a offset basis.
 */
const FNV_OFFSET_BASIS = 0x811c9dc5;

/**
 * FNV-1a prime.
 */
const FNV_PRIME = 0x01000193;

/**
 * Fallback sprite name.
 */
const DEFAULT_SPRITE_NAME = "sprite";

/**
 * Fallback atlas name.
 */
const DEFAULT_ATLAS_NAME = "atlas";

/**
 * Whitespace pattern.
 */
const WHITESPACE = /\s+/g;

/**
 * Layer fills, strokes, effects and corners.
 */
type LayerVisualsData = {
  fills: readonly Paint[] | symbol,
  strokes: readonly Paint[],
  strokeWeight: number | symbol,
  effects: readonly Effect[],
  cornerRadius?: number | symbol,
}

/**
 * Hashes bytes with 32-bit FNV-1a.
 * @param bytes - Bytes to hash.
 * @returns 8-character hex hash.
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
 * Creates a key shared by identical graphics.
 * @param width - Rendered width.
 * @param height - Rendered height.
 * @param imageHash - Rendered image hash.
 * @returns Graphic key.
 */
export function createGraphicKey(width: number, height: number, imageHash: string): string {
  return `${width}x${height}:${imageHash}`;
}

/**
 * Groups items by key, keeping first-seen order.
 * @param items - Items to group.
 * @param resolveKey - Key resolver.
 * @returns Groups.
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
 * Converts a layer name to a sprite name.
 * @param layerName - Layer name.
 * @returns Sprite name, or a default.
 */
export function convertLayerNameToSpriteName(layerName: string): string {
  const sanitizedName = sanitizeSpriteName(layerName);
  const spriteName = sanitizedName.replace(WHITESPACE, "_");
  return spriteName || DEFAULT_SPRITE_NAME;
}

/**
 * Makes names unique with numeric suffixes.
 * @param names - Names, in order.
 * @param takenNames - Names already in use.
 * @returns Unique names.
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
 * Gets the pulled atlas name: the GUI name if there is one.
 * @param rootNames - GUI layer names.
 * @returns Atlas name.
 */
export function resolvePulledAtlasName(rootNames: string[]): string {
  const [ rootName ] = rootNames;
  const atlasName = rootNames.length === 1 ? convertLayerNameToSpriteName(rootName) : DEFAULT_ATLAS_NAME;
  return atlasName === DEFAULT_SPRITE_NAME ? DEFAULT_ATLAS_NAME : atlasName;
}

/**
 * Checks whether a paint is visible and not transparent.
 * @param paint - Paint to check.
 * @returns Whether the paint is visible and not fully transparent.
 */
function isPaintVisible(paint: Paint): boolean {
  return paint.visible !== false && paint.opacity !== 0;
}

/**
 * Checks whether visuals need a sprite instead of a plain box.
 * @param visuals - Layer visuals.
 * @returns Whether a sprite is needed.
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
 * Describes sprites copied from other atlases.
 * @param movedSpriteCount - Copied sprites.
 * @param movedInstanceCount - Switched instances.
 * @returns Detail, or empty.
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
 * Formats a pull-out report as a notification.
 * @param counts - Pull-out counts.
 * @returns Message.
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
 * Renames a moved sprite instance, unless it was renamed by hand.
 * @param instanceName - Current name.
 * @param previousSpriteName - Old sprite name.
 * @param spriteName - New sprite name.
 * @param skipPrefix - Skip prefix.
 * @returns Instance name.
 */
export function resolveMovedInstanceName(instanceName: string, previousSpriteName: string, spriteName: string, skipPrefix: string): string {
  const isSkipped = !!skipPrefix && instanceName.startsWith(skipPrefix);
  const prefix = isSkipped ? skipPrefix : "";
  const baseName = instanceName.slice(prefix.length);
  return baseName === previousSpriteName ? `${prefix}${spriteName}` : instanceName;
}

/**
 * Keeps the textures of the given atlases, plus dynamic ones.
 * @param textures - Texture data.
 * @param atlasIds - Atlas ids, or undefined for all.
 * @returns Kept textures.
 */
export function keepTextureAtlases(textures: TextureResourceData, atlasIds?: FigmaNodeId[]): TextureResourceData {
  const entries = Object.entries(textures);
  const keptEntries = atlasIds ? entries.filter(([ , texture ]) => !("id" in texture) || atlasIds.includes(texture.id)) : entries;
  return Object.fromEntries(keptEntries);
}

/**
 * Keeps the given atlases, plus dynamic ones.
 * @param atlases - Atlases.
 * @param atlasIds - Atlas ids, or undefined for all.
 * @returns Kept atlases.
 */
export function keepAtlasLayers(atlases: AtlasLayer[], atlasIds?: FigmaNodeId[]): AtlasLayer[] {
  return atlasIds ? atlases.filter(atlas => isAtlasLayerKept(atlas, atlasIds)) : atlases;
}

/**
 * Checks whether an atlas is kept.
 * @param atlas - Atlas.
 * @param atlasIds - Atlas ids.
 * @returns Whether it is kept.
 */
function isAtlasLayerKept(atlas: AtlasLayer, atlasIds: FigmaNodeId[]): boolean {
  if ("id" in atlas) {
    const atlasId = resolveFigmaNodeId(atlas);
    return atlasIds.includes(atlasId);
  }
  return true;
}
