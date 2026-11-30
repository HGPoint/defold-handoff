type SelectionData = {
  gui: Exclude<ExportableLayer, SliceLayer>[],
  gameObjects: Exclude<ExportableLayer, SliceLayer>[],
  atlases: ComponentSetNode[],
  layers: SceneNode[],
  sections: SectionNode[],
}

type SelectionUIData = {
  gui: PluginGUINodeData[],
  gameObjects: PluginGameObjectData[],
  atlases: PluginAtlasData[],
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
  "purgeUnusedData"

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
  "removeAtlases" |
  "fixAtlases" |
  "sortAtlasesAlphabet" |
  "sortAtlasesSize" |
  "fitAtlases" |
  "validateAtlases" |
  "copyAtlases"

type PluginMessageSpineAction =
  "exportGUISpine" |
  "exportGUISpineAttachments" |
  "spinesExported"

type PluginMessagePSDAction =
  "exportGUIPSD" |
  "psdExported"

type PluginMessageSectionAction =
  "updateSection" |
  "removeSections"

type PluginMessageBundleAction =
  "exportBundle" |
  "exportBareBundle" |
  "bundleExported"

type PluginMessagesLayerAction =
  "restoreSlice9" |
  "requestImage" |
  "imageExtracted"
