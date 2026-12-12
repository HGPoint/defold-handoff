type SelectionData = {
  gui: Exclude<ExportableLayer, SliceLayer>[],
  gameObjects: Exclude<ExportableLayer, SliceLayer>[],
  atlases: ComponentSetNode[],
  sprites: ComponentNode[],
  layers: SceneNode[],
  sections: SectionNode[],
}

type SelectionUIData = {
  gui: PluginGUINodeData[],
  gameObjects: PluginGameObjectData[],
  atlases: PluginAtlasData[],
  sprites: PluginSpriteData[],
  layers: SceneNode[],
  sections: PluginSectionData[],
  project: ProjectData,
  context?: WithNull<PluginContextData>,
  meta?: WithNull<SelectionUIMetaData>,
}

type SelectionUIMetaData = {
  canTryMatch?: boolean,
  originalValues?: WithNull<PluginGUINodeData>,
  atlasSpriteCount?: number,
  textScale?: Vector4,
  canPullSpriteNames?: boolean,
  templateLastExportedAt?: WithNull<string>,
  trimmedSlice9?: WithNull<Vector4>,
  inspection?: WithNull<LayerInspectionUIData>,
}

type SectionSettingsData = {
  bundled: boolean,
  jumbo: string,
  extension: string,
  ignore: boolean,
  layers: ProjectLayerData[],
  materials: ProjectMaterialData[],
  ignorePrefixes: boolean,
}

type PluginSectionData = { id: string } & SectionSettingsData

type PluginContextData = Pick<SectionSettingsData, "layers" | "materials" | "ignorePrefixes">

type AtlasSettingsData = {
  extension: string,
  ignore: boolean,
}

type PluginAtlasData = { id: string } & AtlasSettingsData

type PluginAtlasesData = NullableProperties<Pick<AtlasSettingsData, "ignore">>

type SpriteSettingsData = {
  alias: string,
  exclude: boolean,
  theme: string,
}

type SpriteIdentityData = {
  id: string,
  name: string,
  atlas: string,
  size: Vector4,
}

type PluginSpriteData = SpriteIdentityData & SpriteSettingsData

type PluginSpritesData = NullableProperties<Pick<SpriteSettingsData, "exclude" | "theme">>

type PluginGUINodeDefoldData =
  Required<Pick<GUINodeDefoldData, "layer" | "material">> &
  Pick<GUINodeDefoldData,
    "id" |
    "type" |
    "enabled" |
    "visible" |
    "inherit_alpha" |
    "blend_mode" |
    "scale" |
    "slice9" |
    "pivot" |
    "size_mode" |
    "xanchor" |
    "yanchor" |
    "adjust_mode" |
    "clipping_mode" |
    "clipping_inverted" |
    "font"
  >

type PluginGUINodeData = PluginGUINodeDefoldData & GUINodeSettingsData & FigmaNodeIdentityData

type PluginGUINodesData = NullableProperties<Pick<GUINodeSettingsData, "exclude" | "screen" | "skip" | "fixed" | "cloneable">>

type PluginGameObjectDefoldData =
  Required<Pick<GameObjectDefoldBaseData, "id" | "type" | "position">> &
  Pick<GameObjectDefoldBaseData, "blend_mode" | "material" | "slice9" | "pivot" | "size_mode"> &
  { scale: Vector4 }

type PluginGameObjectData = PluginGameObjectDefoldData & GameObjectSettingsData & FigmaNodeIdentityData

type PluginData = {
  defoldProject?: WithNull<ProjectData>,
  defoldSection?: WithNull<PluginSectionData>,
  defoldGUINode?: WithNull<PluginGUINodeData>,
  defoldGameObject?: WithNull<PluginGameObjectData>,
  defoldAtlas?: WithNull<PluginAtlasData>,
  defoldSprite?: WithNull<SpriteSettingsData>,
  defoldTemplateExport?: WithNull<TemplateExportData>,
  defoldSlice9Trim?: WithNull<Slice9TrimData>,
  defoldSlice9?: WithNull<boolean>,
} & {
  [key in PluginGUINodeDataOverrideKey]?: WithNull<PluginGUINodeData>
}

type PluginGUINodeDataOverrideKey = `defoldGUINodeOverride-${string}`

type PluginDataKey = keyof PluginData

type UIMessage = {
  pluginMessage: PluginMessage,
}

type PluginMessage = {
  type: PluginMessageAction,
  data?: PluginMessagePayload,
}

type PluginMessagePayload = {
  mode?: UIMode,
  project?: Partial<ProjectData>,
  selection?: SelectionUIData,
  bundle?: BundleData,
  gui?: PluginGUINodeData[],
  guiNode?: PluginGUINodeData,
  gameObject?: PluginGameObjectData,
  atlas?: PluginAtlasData,
  bundleExportOptions?: BundleExportOptions,
  slice9TrimSource?: Slice9TrimSourceData,
  slice9TrimResult?: Slice9TrimResultData,
  maintenanceTarget?: MaintenanceTargetData,
  maintenanceReport?: WithNull<MaintenanceReportUIData>,
  atlasesSettings?: PluginAtlasesData,
  sprite?: PluginSpriteData,
  spritesSettings?: PluginSpritesData,
  section?: PluginSectionData,
  scheme?: string,
  image?: Uint8Array,
  option?: number | string | boolean,
}

type PluginMessageAction =
  PluginMessageStateAction |
  PluginMessageUIAction |
  PluginMessageProjectAction |
  PluginMessageBundleAction |
  PluginMessageSectionAction |
  PluginMessageGUIAction |
  PluginMessagesGameObjectAction |
  PluginMessagesAtlasAction |
  PluginMessageSpineAction |
  PluginMessagePSDAction |
  PluginMessagesLayerAction

type PluginMessageUIAction =
  "refreshPlugin" |
  "modeChanged" |
  "collapseUI" |
  "expandUI"

type PluginMessageStateAction =
  "selectionChanged"

type PluginMessageProjectAction =
  "updateProject" |
  "purgeUnusedData" |
  "scanFile" |
  "fileScanned" |
  "cleanUpLeftovers" |
  "selectLayerById" |
  "removeLayerPluginData" |
  "resetGUINodeOverride" |
  "keepNodeData" |
  "keepNodeDataEverywhere" |
  "unmarkAtlasById"

type PluginMessageGUIAction =
  "logGUI" |
  "exportGUI" |
  "guiExported" |
  "copyGUI" |
  "guiCopied" |
  "copyGUIScheme" |
  "guiSchemeCopied" |
  "updateGUI" |
  "updateGUINode" |
  "removeGUI" |
  "removeGUIOverrides" |
  "removeGUITreeOverrides" |
  "switchTemplatesToReplacement" |
  "fixGUI" |
  "fixGUIText" |
  "matchGUINodeToGUIParent" |
  "matchGUINodeToGUIChild" |
  "resizeGUIToScreen" |
  "forceGUIChildrenOnScreen" |
  "validateGUI"

type PluginMessagesGameObjectAction =
  "exportGameCollections" |
  "gameCollectionsExported" |
  "copyGameCollection" |
  "gameCollectionCopied" |
  "updateGameObject" |
  "removeGameObjects" |
  "fixGameObjects" |
  "validateGameObjects"

type PluginMessagesAtlasAction =
  "exportAtlases" |
  "exportGUIAtlases" |
  "exportGameCollectionAtlases" |
  "atlasesExported" |
  "exportSprites" |
  "spritesExported" |
  "createAtlas" |
  "restoreAtlases" |
  "addSprites" |
  "updateAtlas" |
  "updateAtlases" |
  "removeAtlases" |
  "fixAtlases" |
  "sortAtlasesAlphabet" |
  "sortAtlasesSize" |
  "fitAtlases" |
  "validateAtlases" |
  "copyAtlases" |
  "pullAtlasOutOfGUI" |
  "cloneWithAtlas" |
  "updateSprite" |
  "updateSprites" |
  "fixSprites"

type PluginMessageSpineAction =
  "exportGUISpine" |
  "exportGUISpineAttachments" |
  "spinesExported"

type PluginMessagePSDAction =
  "exportGUIPSD" |
  "psdExported"

type PluginMessageSectionAction =
  "updateSection" |
  "removeSections" |
  "sortSectionAtlasesName" |
  "packSectionAtlases"

type PluginMessageBundleAction =
  "exportBundle" |
  "exportBareBundle" |
  "exportBundleWithoutTemplates" |
  "exportCustomBundle" |
  "exportGeneratedAtlasBundle" |
  "bundleExported"

type PluginMessagesLayerAction =
  "requestSlice9TrimSource" |
  "slice9TrimSourceExtracted" |
  "createSlice9TrimmedCopy" |
  "restoreSlice9" |
  "pullSpriteNames" |
  "requestImage" |
  "imageExtracted"
