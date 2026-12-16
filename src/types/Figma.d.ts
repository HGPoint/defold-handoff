type FigmaNodeId = Brand<string, "FigmaNodeId">

type DataLayer = BoxLayer | TextLayer | RectangleNode | ComponentSetNode | SectionNode | DocumentNode

type ExportableLayer = BoxLayer | TextLayer | RectangleNode | SliceLayer

type ContextLayer = ExportableLayer | ComponentSetNode

type BoxLayer = FrameNode | ComponentNode | InstanceNode

type TextLayer = TextNode

type AtlasLayer = ComponentSetNode | DynamicAtlas

type SliceLayer = SliceNode

type SlotLayer = SlotNode

type FigmaNodeIdentityData = {
  figma_node_id: FigmaNodeId,
  figma_node_type: NodeType,
}

type FigmaLayerGeometryData = {
  figma_size: Vector4,
  figma_position: Vector4,
}

type ExportableLayerData = {
  exportable_layer: ExportableLayer,
  exportable_layer_name: string,
  exportable_layer_id: FigmaNodeId,
}

type PixelImage = {
  width: number,
  height: number,
  data: Uint8ClampedArray,
}

type Slice9TrimSourceData = {
  layerId: FigmaNodeId,
  layerName: string,
  image: Uint8Array,
  scale: number,
  size: Vector4,
  borders: Vector4,
}

type Slice9TrimResultData = {
  layerId: FigmaNodeId,
  image: Uint8Array,
  scale: number,
  size: Vector4,
  borders: Vector4,
}

type Slice9CutAxes = {
  horizontal: boolean,
  vertical: boolean,
}

type Slice9CutRange = {
  start: number,
  end: number,
}

type Slice9CutZones = {
  columns: WithNull<Slice9CutRange>,
  rows: WithNull<Slice9CutRange>,
}

type Slice9TrimData = {
  borders: Vector4,
}
