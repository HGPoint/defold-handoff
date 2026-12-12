type AtlasExportPipelineData = {
  layer: AtlasLayer,
  parameters: AtlasExportParameters,
}

type AtlasData = {
  id: string,
  name: string,
  atlas: AtlasDefoldData,
  images: SpriteData[],
}

type AtlasExportParameters = {
  scale: number,
  usedSprites: string[],
}

type SpriteData = {
  name: string,
  directory: string,
  format: SpriteFormat,
  sprite: SpriteDefoldData,
  data: WithNull<Uint8Array>,
}

type SpriteFormat = "PNG" | "JPG" | "SVG";

type SerializedAtlasData = SerializedData & {
  images: SerializedSpriteData[],
}

type SerializedSpriteData = {
  name: string,
  format: SpriteFormat,
  directory: string,
  data: WithNull<Uint8Array>,
}

type DynamicAtlas = {
  name: string,
  images: (SliceNode | TextNode)[]
}

type PackingRectangle = {
  x: number,
  y: number,
  width: number,
  height: number,
}

type PackingItem = {
  id: string,
  width: number,
  height: number,
}

type PackingPlacement = {
  id: string,
  x: number,
  y: number,
}

type PackingLayout = {
  placements: PackingPlacement[],
  width: number,
  height: number,
}

type PackingOptions = {
  spacing: number,
  maxWidth: number,
}

type MaxRectsState = {
  freeRectangles: PackingRectangle[],
  placements: PackingPlacement[],
}

type RowState = {
  x: number,
  y: number,
  rowHeight: number,
  placements: PackingPlacement[],
}

type AtlasExtractionCounts = {
  spriteCount: number,
  replacedCount: number,
  movedSpriteCount: number,
  movedInstanceCount: number,
  skippedInstanceCount: number,
  skippedMaskedCount: number,
  failedCount: number,
}

type AtlasExtractionReport = AtlasExtractionCounts & {
  atlas: WithNull<ComponentSetNode>,
}

type LayerCloneResult = {
  report: AtlasExtractionReport,
  clones: SceneNode[],
}
