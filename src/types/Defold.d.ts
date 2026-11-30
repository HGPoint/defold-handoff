type Vector4 = {
  x: number,
  y: number,
  z: number,
  w: number,
}

type GUINodeType = "TYPE_TEXT" | "TYPE_BOX" | "TYPE_TEMPLATE" | "TYPE_CUSTOM"

type AdjustReference = "ADJUST_REFERENCE_PARENT"

type GameObjectType = "TYPE_EMPTY" | "TYPE_SPRITE" | "TYPE_LABEL"

type SizeMode = "SIZE_MODE_AUTO" | "SIZE_MODE_MANUAL"

type XAnchor = "XANCHOR_NONE" | "XANCHOR_LEFT" | "XANCHOR_RIGHT"

type YAnchor = "YANCHOR_NONE" | "YANCHOR_TOP" | "YANCHOR_BOTTOM"

type Pivot = "PIVOT_CENTER" | "PIVOT_N" | "PIVOT_NE" | "PIVOT_E" | "PIVOT_SE" | "PIVOT_S" | "PIVOT_SW" | "PIVOT_W" | "PIVOT_NW"

type AdjustMode = "ADJUST_MODE_FIT" | "ADJUST_MODE_ZOOM" | "ADJUST_MODE_STRETCH"

type ClippingMode = "CLIPPING_MODE_NONE" | "CLIPPING_MODE_STENCIL"

type BlendingMode = "BLEND_MODE_ALPHA" | "BLEND_MODE_ADD" | "BLEND_MODE_MULTIPLY" | "BLEND_MODE_SCREEN"

type SpriteTrimMode = "SPRITE_TRIM_MODE_OFF"

type GUIDefoldData = {
  script: string,
  background_color: Vector4,
  material: string,
  adjust_reference: AdjustReference,
  max_nodes: number,
}

type GUINodeDefoldData = {
  type: GUINodeType,
  id: string,
  parent?: string,
  enabled: boolean,
  visible: boolean,
  position: Vector4,
  rotation: Vector4,
  scale: Vector4,
  size: Vector4,
  inherit_alpha: boolean,
  color: Vector4,
  alpha: number,
  text?: string,
  font?: string,
  outline?: Vector4,
  outline_alpha?: number,
  line_break?: boolean,
  text_leading?: number,
  text_tracking?: number,
  shadow?: Vector4,
  shadow_alpha?: number,
  texture?: string,
  size_mode: SizeMode,
  slice9: Vector4,
  layer?: string,
  material?: string,
  xanchor: XAnchor,
  yanchor: YAnchor,
  pivot: Pivot,
  adjust_mode: AdjustMode,
  clipping_mode: ClippingMode,
  clipping_visible: boolean,
  clipping_inverted: boolean,
  blend_mode: BlendingMode,
  custom_type: number,
  template_node_child: boolean,
}

type GameCollectionDefoldData = {
  name: string,
  scale_along_z: number,
}

type GameObjectDefoldBaseData = {
  type?: GameObjectType,
  id: string,
  children?: string[],
  position: Vector4,
  rotation: Vector4,
  size?: Vector4,
  text?: string,
  color?: Vector4,
  outline?: Vector4,
  shadow?: Vector4,
  line_break?: boolean,
  leading?: number,
  tracking?: number,
  image?: string,
  default_animation?: string,
  size_mode?: SizeMode,
  slice9?: Vector4,
  pivot?: Pivot,
  blend_mode?: BlendingMode,
  material?: string,
  textures?: string,
}

type GameObjectDefoldScaleData =
  { scale: Vector4, scale3?: never } |
  { scale?: never, scale3: Vector4 }

type GameObjectDefoldData = GameObjectDefoldBaseData & GameObjectDefoldScaleData

type AtlasDefoldData = {
  margin: number,
  extrude_borders: number,
  inner_padding: number,
  max_page_width: number,
  max_page_height: number,
}

type SpriteDefoldData = {
  sprite_trim_mode: SpriteTrimMode,
}
