/**
 * Figma layer types used by the plugin.
 * @packageDocumentation
 */

/**
 * Figma node id.
 */
type FigmaNodeId = Brand<string, "FigmaNodeId">

/**
 * Layer that can hold plugin data.
 */
type DataLayer = BoxLayer | TextLayer | RectangleNode | ComponentSetNode | SectionNode | DocumentNode

/**
 * Layer that can be exported as a GUI node or game object.
 */
type ExportableLayer = BoxLayer | TextLayer | RectangleNode | SliceLayer

/**
 * Layer that can supply export context.
 */
type ContextLayer = ExportableLayer | ComponentSetNode

/**
 * Layer exported as a box node.
 */
type BoxLayer = FrameNode | ComponentNode | InstanceNode

/**
 * Layer exported as a text node.
 */
type TextLayer = TextNode

/**
 * Atlas layer, static or dynamic.
 */
type AtlasLayer = ComponentSetNode | DynamicAtlas

/**
 * Slice layer.
 */
type SliceLayer = SliceNode

/**
 * Slot layer.
 */
type SlotLayer = SlotNode

/**
 * Figma node id and type of an exported node.
 */
type FigmaNodeIdentityData = {
  figma_node_id: FigmaNodeId,
  figma_node_type: NodeType,
}

/**
 * Figma size and position of an exported node.
 */
type FigmaLayerGeometryData = {
  figma_size: Vector4,
  figma_position: Vector4,
}

/**
 * Source layer of an exported node.
 */
type ExportableLayerData = {
  exportable_layer: ExportableLayer,
  exportable_layer_name: string,
  exportable_layer_id: FigmaNodeId,
}

/**
 * Decoded RGBA image.
 */
type PixelImage = {
  width: number,
  height: number,
  data: Uint8ClampedArray,
}

/**
 * Layer image sent to the UI for slice 9 trimming.
 */
type Slice9TrimSourceData = {
  layerId: FigmaNodeId,
  layerName: string,
  image: Uint8Array,
  scale: number,
  size: Vector4,
  borders: Vector4,
}

/**
 * Trimmed image sent back from the UI.
 */
type Slice9TrimResultData = {
  layerId: FigmaNodeId,
  image: Uint8Array,
  scale: number,
  size: Vector4,
  borders: Vector4,
}

/**
 * Axes a slice 9 trim cuts along.
 */
type Slice9CutAxes = {
  horizontal: boolean,
  vertical: boolean,
}

/**
 * Pixel range removed by a slice 9 trim.
 */
type Slice9CutRange = {
  start: number,
  end: number,
}

/**
 * Run of identical image lines, from its first to its last line.
 */
type UniformLineRun = {
  start: number,
  end: number,
}

/**
 * Column and row ranges removed by a slice 9 trim.
 */
type Slice9CutZones = {
  columns: WithNull<Slice9CutRange>,
  rows: WithNull<Slice9CutRange>,
}

/**
 * Slice 9 borders after trimming.
 */
type Slice9TrimData = {
  borders: Vector4,
}

/**
 * Position of a cell along one axis: the start border, the stretched middle or the end border.
 */
type Slice9AxisPart = "start" | "center" | "end"

/**
 * One of the nine slice 9 cells.
 */
type Slice9Cell = {
  name: string,
  horizontal: Slice9AxisPart,
  vertical: Slice9AxisPart,
}

/**
 * Placement of a service frame along one axis.
 */
type Slice9AxisPlacement = {
  enabled: boolean,
  size: number,
  offset: number,
  cloneOffset: number,
  constraint: "MIN" | "STRETCH" | "MAX",
  finalSize: number,
  finalOffset: number,
}

/**
 * Width and height of a layer.
 */
type Slice9Size = {
  width: number,
  height: number,
}

/**
 * Everything needed to create one service frame.
 */
type Slice9CellPlan = {
  name: string,
  horizontal: Slice9AxisPlacement,
  vertical: Slice9AxisPlacement,
  scaleMode: "TILE" | "CROP",
}

/**
 * Slice 9 borders and the scale a placeholder is shown at.
 */
type ReconciledSlice9 = {
  slice9: Vector4,
  scale: number,
}

/**
 * Child order being built.
 */
type ChildOrderAccumulator = {
  order: string[],
  remainingIds: string[],
}
