/**
 * Atlas, sprite and packing types.
 * @packageDocumentation
 */

/**
 * Input of the atlas export pipeline.
 */
type AtlasExportPipelineData = {
  layer: AtlasLayer,
  parameters: AtlasExportParameters,
}

/**
 * Atlas prepared for export with its sprite images.
 */
type AtlasData = {
  id: string,
  name: string,
  atlas: AtlasDefoldData,
  images: SpriteData[],
}

/**
 * Atlas export settings.
 */
type AtlasExportParameters = {
  scale: number,
  usedSprites: string[],
}

/**
 * Sprite prepared for export.
 */
type SpriteData = {
  name: string,
  directory: string,
  format: SpriteFormat,
  sprite: SpriteDefoldData,
  data: WithNull<Uint8Array>,
}

/**
 * Sprite image format.
 */
type SpriteFormat = "PNG" | "JPG" | "SVG";

/**
 * Atlas file with its sprite images.
 */
type SerializedAtlasData = SerializedData & {
  images: SerializedSpriteData[],
}

/**
 * Sprite image file.
 */
type SerializedSpriteData = {
  name: string,
  format: SpriteFormat,
  directory: string,
  data: WithNull<Uint8Array>,
}

/**
 * Atlas generated at export time, such as text sprites.
 */
type DynamicAtlas = {
  name: string,
  images: (SliceNode | TextNode)[]
}

/**
 * Rectangle in atlas packing space.
 */
type PackingRectangle = {
  x: number,
  y: number,
  width: number,
  height: number,
}

/**
 * Item to pack.
 */
type PackingItem = {
  id: string,
  width: number,
  height: number,
}

/**
 * Position of a packed item.
 */
type PackingPlacement = {
  id: string,
  x: number,
  y: number,
}

/**
 * Packing result with its bounds.
 */
type PackingLayout = {
  placements: PackingPlacement[],
  width: number,
  height: number,
}

/**
 * Packing settings.
 */
type PackingOptions = {
  spacing: number,
  maxWidth: number,
}

/**
 * State of the max rects packer.
 */
type MaxRectsState = {
  freeRectangles: PackingRectangle[],
  placements: PackingPlacement[],
}

/**
 * State of the row packer.
 */
type RowState = {
  x: number,
  y: number,
  rowHeight: number,
  placements: PackingPlacement[],
}

/**
 * Counts of what an atlas pull-out did.
 */
type AtlasExtractionCounts = {
  spriteCount: number,
  replacedCount: number,
  movedSpriteCount: number,
  movedInstanceCount: number,
  skippedInstanceCount: number,
  skippedMaskedCount: number,
  failedCount: number,
}

/**
 * Atlas pull-out report.
 */
type AtlasExtractionReport = AtlasExtractionCounts & {
  atlas: WithNull<ComponentSetNode>,
}

/**
 * Clones made with their own atlas, and the pull-out report.
 */
type LayerCloneResult = {
  report: AtlasExtractionReport,
  clones: SceneNode[],
}
