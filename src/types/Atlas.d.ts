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
  transformedOnAtlasPage?: boolean,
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
  transformedOnAtlasPage?: boolean,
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

/**
 * Scores a spot for an item; lower is better.
 */
type PlacementScorer = (free: PackingRectangle, width: number, height: number, placed: PackingRectangle[]) => number[];

/**
 * Orders items for packing.
 */
type ItemComparer = (first: PackingItem, second: PackingItem) => number;

/**
 * State of a fixed-size bin packing.
 */
type BinPacking = {
  freeRectangles: PackingRectangle[],
  placed: PackingRectangle[],
  placements: PackingPlacement[],
}

/**
 * Sprite component with its atlas and name.
 */
type SpriteSourceData = {
  atlas: ComponentSetNode,
  component: ComponentNode,
  spriteName: string,
};

/**
 * Graphic layer with its identity key.
 */
type GraphicData = {
  layer: SceneNode,
  key: string,
}

/**
 * Sprite component with the instances using it.
 */
type SpriteSource = {
  component: ComponentNode,
  instances: InstanceNode[],
}

/**
 * Counts of replaced and failed layers.
 */
type ReplacementCounts = {
  replacedCount: number,
  failedCount: number,
}

/**
 * Graphics, sprite instances and skip counts collected for a pull-out.
 */
type ExtractionCollection = {
  graphics: SceneNode[],
  spriteInstances: InstanceNode[],
  backgrounds: (FrameNode | ComponentNode)[],
  maskedContainers: (FrameNode | ComponentNode)[],
  visitedComponentIds: Set<string>,
  followInstances: boolean,
  collectsSprites: boolean,
  skippedInstanceCount: number,
  skippedMaskedCount: number,
}

/**
 * Pull-out options.
 */
type PullAtlasOptions = {
  atlasName?: string,
  followInstances?: boolean,
  switchesLayersToAtlas?: boolean,
}

/**
 * Layers rendered in place of backgrounds and masked content.
 */
type GraphicStandIns = {
  layers: SceneNode[],
  temporaryLayers: SceneNode[],
}

/**
 * Sprites made for the new atlas.
 */
type AtlasSprites = {
  graphicGroups: GraphicData[][],
  copies: ComponentNode[],
  copyNames: string[],
  graphicSprites: ComponentNode[],
  graphicSpriteNames: string[],
}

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
