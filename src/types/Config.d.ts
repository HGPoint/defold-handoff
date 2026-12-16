/**
 * Plugin configuration types.
 * @packageDocumentation
 */

/**
 * Default GUI node values omitted from exports.
 */
type GUINodeDefoldDefaultValues = Required<Pick<GUINodeDefoldData,
  "scale" |
  "enabled" |
  "visible" |
  "slice9" |
  "layer" |
  "material" |
  "color" |
  "alpha" |
  "inherit_alpha" |
  "xanchor" |
  "yanchor" |
  "pivot" |
  "size_mode" |
  "adjust_mode" |
  "clipping_mode" |
  "clipping_visible" |
  "clipping_inverted" |
  "blend_mode" |
  "custom_type" |
  "template_node_child"
>>

/**
 * Default game object values omitted from exports.
 */
type GameObjectDefoldDefaultValues = Required<Pick<GameObjectDefoldBaseData,
  "position" |
  "slice9" |
  "material" |
  "pivot" |
  "size_mode" |
  "blend_mode"
>> & {
  scale: Vector4,
}

declare module "config/config.json" {
  const value: {
    ui: Required<UIData>,
    uiSize: {
      expanded: {
        width: number,
        height: number,
      },
      collapsed: {
        width: number,
        height: number,
      }
    },
    screenSize: Vector4,
    paths: ProjectPathData
    constKeys: string[]
    guiDefaultValues: Omit<GUIDefoldData, "background_color">,
    guiNodeDefaultValues: GUINodeDefoldDefaultValues,
    guiNodeDefaultSpecialValues: GUINodeSettingsData,
    gameCollectionDefaultValues: GameCollectionDefoldData,
    gameObjectDefaultValues: GameObjectDefoldDefaultValues,
    gameObjectDefaultSpecialValues: GameObjectSettingsData,
    atlasMaxSize: number,
    atlasPadding: number,
    sectionPadding: number,
    sectionAtlasSpacing: number,
    atlasSpritePadding: number,
    atlasDefaultValues: AtlasDefoldData,
    atlasDefaultSpecialValues: AtlasSettingsData,
    atlasImageDefaultValues: SpriteDefoldData,
    spriteDefaultSpecialValues: SpriteSettingsData,
    sectionDefaultValues: SectionSettingsData,
    defaultFontSize: number,
    defaultBundleExportOptions: BundleExportOptions,
    defaultDesignScale: number,
    defaultTargetScale: number,
    defaultFontStrokeRatio: number,
    defaultFontFamilies: ProjectFontData[],
    fontStrokeRatio: number,
    autoskip: string,
    omitDefaultValues: boolean,
    sizeModes: Record<string, SizeMode>,
    blendModes: Record<string, BlendingMode>,
    pivots: Record<string, Pivot>,
    xAnchors: Record<string, XAnchor>,
    yAnchors: Record<string, YAnchor>,
    adjustModes: Record<string, AdjustMode>,
    clippingModes: Record<string, ClippingMode>,
    psdPadding: number,
  };

  export default value;
}
