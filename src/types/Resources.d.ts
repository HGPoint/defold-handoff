type ResourcePath = Brand<string, "ResourcePath">

type SpriteResourceData = string[]

type ResourceVariantPipelineData = {
  layer: SceneNode,
  skipVariants: boolean,
}

type TextureResourceData = Record<string, TextureAtlasData>

type TextureAtlasData = TextureStaticAtlasData | TextureDynamicAtlasData

type TextureStaticAtlasData = {
  id: FigmaNodeId,
  path: ResourcePath,
  ignore: boolean,
}

type TextureDynamicAtlasData = {
  sprites: TextureDynamicAtlasSpritesData,
  path: ResourcePath,
}

type TextureDynamicAtlasSpritesData = {
  atlasName: string,
  ids: FigmaNodeId[],
}

type TextureVariantPipelineData = ResourceVariantPipelineData & {
  textAsSprites: boolean,
  textSpriteDataKey: "defoldGUINode" | "defoldGameObject",
  atlasIds?: FigmaNodeId[],
}

type FontData = Record<string, string>

type LayerData = string[]

type SpineResourceData = Record<string, string>
