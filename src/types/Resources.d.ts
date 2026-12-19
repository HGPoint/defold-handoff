/**
 * Export resource types: textures, fonts, layers and spines.
 * @packageDocumentation
 */

/**
 * Defold resource path.
 */
type ResourcePath = Brand<string, "ResourcePath">

/**
 * Sprite names.
 */
type SpriteResourceData = string[]

/**
 * Input of a resource variant pipeline.
 */
type ResourceVariantPipelineData = {
  layer: SceneNode,
  skipVariants: boolean,
}

/**
 * Textures by atlas name.
 */
type TextureResourceData = Record<string, TextureAtlasData>

/**
 * Texture atlas, static or dynamic.
 */
type TextureAtlasData = TextureStaticAtlasData | TextureDynamicAtlasData

/**
 * Atlas from the document.
 */
type TextureStaticAtlasData = {
  id: FigmaNodeId,
  path: ResourcePath,
  ignore: boolean,
}

/**
 * Atlas generated at export time.
 */
type TextureDynamicAtlasData = {
  sprites: TextureDynamicAtlasSpritesData,
  path: ResourcePath,
}

/**
 * Sprites of a generated atlas.
 */
type TextureDynamicAtlasSpritesData = {
  atlasName: string,
  ids: FigmaNodeId[],
}

/**
 * Input of the texture variant pipeline.
 */
type TextureVariantPipelineData = ResourceVariantPipelineData & {
  textAsSprites: boolean,
  textSpriteDataKey: "defoldGUINode" | "defoldGameObject",
  atlasIds?: FigmaNodeId[],
}

/**
 * Font paths by name.
 */
type FontData = Record<string, string>

/**
 * GUI layer names.
 */
type LayerData = string[]

/**
 * Spine scene paths by name.
 */
type SpineResourceData = Record<string, string>

/**
 * Textures, fonts and Spine scenes a GUI uses, collected in one walk.
 */
type GUIResourceData = {
  textures: TextureResourceData,
  fonts: FontData,
  spines: SpineResourceData,
}
