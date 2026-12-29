/**
 * Plugin data, selection and message types.
 * @packageDocumentation
 */

/**
 * Selected layers sorted by kind.
 */
type SelectionData = {
  gui: Exclude<ExportableLayer, SliceLayer>[],
  gameObjects: Exclude<ExportableLayer, SliceLayer>[],
  atlases: ComponentSetNode[],
  sprites: ComponentNode[],
  layers: SceneNode[],
  sections: SectionNode[],
}

/**
 * Selection data sent to the UI.
 */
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

/**
 * Extra selection details for the UI.
 */
type SelectionUIMetaData = {
  layerName?: string,
  canTryMatch?: boolean,
  originalValues?: WithNull<PluginGUINodeData>,
  atlasSpriteCount?: number,
  textScale?: Vector4,
  canPullSpriteNames?: boolean,
  templateLastExportedAt?: WithNull<string>,
  componentSettingsLocked?: boolean,
  trimmedSlice9?: WithNull<Vector4>,
  inspection?: WithNull<LayerInspectionUIData>,
}

/**
 * Section settings.
 */
type SectionSettingsData = {
  bundled: boolean,
  jumbo: string,
  extension: string,
  ignore: boolean,
  layers: ProjectLayerData[],
  materials: ProjectMaterialData[],
  ignorePrefixes: boolean,
}

/**
 * Section data stored on a section.
 */
type PluginSectionData = { id: string } & SectionSettingsData

/**
 * Context settings inherited from sections.
 */
type PluginContextData = Pick<SectionSettingsData, "layers" | "materials" | "ignorePrefixes">

/**
 * Atlas settings.
 */
type AtlasSettingsData = {
  extension: string,
  ignore: boolean,
  exclude: boolean,
}

/**
 * Atlas data stored on an atlas.
 */
type PluginAtlasData = { id: string } & AtlasSettingsData

/**
 * Settings edited across several atlases; null means mixed.
 */
type PluginAtlasesData = NullableProperties<Pick<AtlasSettingsData, "ignore" | "exclude">>

/**
 * Sprite settings.
 */
type SpriteSettingsData = {
  alias: string,
  exclude: boolean,
  theme: string,
}

/**
 * Sprite identity.
 */
type SpriteIdentityData = {
  id: string,
  name: string,
  atlas: string,
  size: Vector4,
}

/**
 * Sprite data shown in the UI.
 */
type PluginSpriteData = SpriteIdentityData & SpriteSettingsData

/**
 * Settings edited across several sprites; null means mixed.
 */
type PluginSpritesData = NullableProperties<Pick<SpriteSettingsData, "exclude" | "theme">>

/**
 * Defold GUI node properties stored on a layer.
 */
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

/**
 * GUI node data stored on a layer.
 */
type PluginGUINodeData = PluginGUINodeDefoldData & GUINodeSettingsData & FigmaNodeIdentityData

/**
 * Settings edited across several GUI nodes; null means mixed.
 */
type PluginGUINodesData = NullableProperties<Pick<GUINodeSettingsData, "exclude" | "screen" | "skip" | "fixed" | "cloneable">>

/**
 * Defold game object properties stored on a layer.
 */
type PluginGameObjectDefoldData =
  Required<Pick<GameObjectDefoldBaseData, "id" | "type" | "position">> &
  Pick<GameObjectDefoldBaseData, "blend_mode" | "material" | "slice9" | "pivot" | "size_mode"> &
  { scale: Vector4 }

/**
 * Game object data stored on a layer.
 */
type PluginGameObjectData = PluginGameObjectDefoldData & GameObjectSettingsData & FigmaNodeIdentityData

/**
 * Plugin data by key.
 */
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

/**
 * Document key of a mirrored instance override.
 */
type PluginGUINodeDataOverrideKey = `defoldGUINodeOverride-${string}`

/**
 * Plugin data key.
 */
type PluginDataKey = keyof PluginData

/**
 * Message received from the plugin.
 */
type UIMessage = {
  pluginMessage: UIUpdateMessage,
}

/**
 * Message the plugin sends to the UI.
 */
type UIUpdateMessage = {
  type: UIUpdateAction,
  data?: PluginMessagePayload,
}

/**
 * Message the UI sends to the plugin.
 */
type PluginRequestMessage = {
  type: PluginRequestAction,
  data?: PluginMessagePayload,
}

/**
 * Plugin-side handler of a UI message.
 */
type UIMessageHandler = (data: PluginMessagePayload) => void

/**
 * Message data.
 */
type PluginMessagePayload = {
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
  exportCheckReport?: ExportCheckReportUIData,
  atlasesSettings?: PluginAtlasesData,
  sprite?: PluginSpriteData,
  spritesSettings?: PluginSpritesData,
  section?: PluginSectionData,
  scheme?: string,
  image?: Uint8Array,
  option?: number | string | boolean,
  errorMessage?: string,
  jobs?: JobData[],
  jobsRevision?: number,
  uiPreferences?: UIPreferencesData,
  panelHeight?: number,
}

/**
 * Message type.
 */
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

/**
 * Message types the plugin sends to the UI.
 */
type UIUpdateAction =
  "selectionChanged" |
  "uiPreferencesLoaded" |
  "jobsChanged" |
  "fileScanned" |
  "exportChecked" |
  "guiExported" |
  "guiCopied" |
  "guiSchemeCopied" |
  "gameCollectionsExported" |
  "gameCollectionCopied" |
  "atlasesExported" |
  "spritesExported" |
  "spinesExported" |
  "psdExported" |
  "bundleExported" |
  "slice9TrimSourceExtracted" |
  "imageExtracted"

/**
 * Message types the UI sends to the plugin.
 */
type PluginRequestAction = Exclude<PluginMessageAction, UIUpdateAction>

/**
 * UI message types.
 */
type PluginMessageUIAction =
  "uiPreferencesLoaded" |
  "saveUIPreferences" |
  "resizePanel" |
  "showUIError" |
  "jobsPresented" |
  "collapseUI" |
  "expandUI"

/**
 * State message types.
 */
type PluginMessageStateAction =
  "selectionChanged" |
  "jobsChanged"

/**
 * Project and maintenance message types.
 */
type PluginMessageProjectAction =
  "updateProject" |
  "scanFile" |
  "fileScanned" |
  "checkExport" |
  "exportChecked" |
  "cleanUpLeftovers" |
  "selectLayerById" |
  "removeLayerPluginData" |
  "resetGUINodeOverride" |
  "keepNodeData" |
  "keepNodeDataEverywhere" |
  "unmarkAtlasById"

/**
 * GUI message types.
 */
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
  "forceGUIChildrenOnScreen"

/**
 * Game object message types.
 */
type PluginMessagesGameObjectAction =
  "exportGameCollections" |
  "gameCollectionsExported" |
  "copyGameCollection" |
  "gameCollectionCopied" |
  "updateGameObject" |
  "removeGameObjects" |
  "fixGameObjects"

/**
 * Atlas and sprite message types.
 */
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
  "copyAtlases" |
  "pullAtlasOutOfGUI" |
  "cloneWithAtlas" |
  "updateSprite" |
  "updateSprites" |
  "fixSprites"

/**
 * Spine message types.
 */
type PluginMessageSpineAction =
  "exportGUISpine" |
  "exportGUISpineAttachments" |
  "spinesExported"

/**
 * PSD message types.
 */
type PluginMessagePSDAction =
  "exportGUIPSD" |
  "exportGUIEditablePSD" |
  "importTextFonts" |
  "psdExported"

/**
 * Section message types.
 */
type PluginMessageSectionAction =
  "updateSection" |
  "removeSections" |
  "sortSectionAtlasesName" |
  "packSectionAtlases"

/**
 * Bundle message types.
 */
type PluginMessageBundleAction =
  "exportBundle" |
  "bundleExported"

/**
 * Layer message types.
 */
type PluginMessagesLayerAction =
  "requestSlice9TrimSource" |
  "slice9TrimSourceExtracted" |
  "createSlice9TrimmedCopy" |
  "restoreSlice9" |
  "pullSpriteNames" |
  "requestImage" |
  "imageExtracted"

/**
 * Plugin data of a layer tree.
 */
type PluginDataSnapshot = {
  values: Record<string, string>,
  children: PluginDataSnapshot[],
}
