type DataLayer = BoxLayer | TextLayer | RectangleNode | ComponentSetNode | SectionNode | DocumentNode

type ExportableLayer = BoxLayer | TextLayer | RectangleNode | SliceLayer

type ContextLayer = ExportableLayer | ComponentSetNode

type BoxLayer = FrameNode | ComponentNode | InstanceNode

type TextLayer = TextNode

type AtlasLayer = ComponentSetNode | DynamicAtlas

type SliceLayer = SliceNode

type SlotLayer = SlotNode

type FigmaNodeIdentityData = {
  figma_node_id: string,
  figma_node_type: NodeType,
}

type FigmaLayerGeometryData = {
  figma_size: Vector4,
  figma_position: Vector4,
}

type ExportableLayerData = {
  exportable_layer: ExportableLayer,
  exportable_layer_name: string,
  exportable_layer_id: string,
}
