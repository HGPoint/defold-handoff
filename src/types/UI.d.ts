type UIMode = "developer" | "designer" | "game-designer" | "maintenance";

type UIData = {
  mode: UIMode,
  collapsed: boolean,
  resetScroll: boolean,
  slice9EditorShown: boolean,
  bundleExportOptions?: BundleExportOptions,
  bundleExportCollapsed?: boolean,
  slice9TrimCollapsed?: boolean,

  guiNodePropertiesCollapsed?: boolean,
  guiNodeSpecialPropertiesCollapsed?: boolean,
  guiNodeToolsCollapsed?: boolean,
  guiNodeActionsCollapsed?: boolean,

  gameObjectPropertiesCollapsed?: boolean,
  gameObjectSpecialPropertiesCollapsed?: boolean,
  gameObjectToolsCollapsed?: boolean,
  gameObjectActionsCollapsed?: boolean,

  gameObjectsToolsCollapsed?: boolean,
  gameObjectsActionsCollapsed?: boolean,

  guiNodesToolsCollapsed?: boolean,
  guiNodesActionsCollapsed?: boolean,

  atlasPropertiesCollapsed?: boolean,
  atlasToolsCollapsed?: boolean,
  atlasActionsCollapsed?: boolean,

  atlasesToolsCollapsed?: boolean,
  atlasesActionsCollapsed?: boolean,

  sectionGUIPropertiesCollapsed?: boolean,
  sectionAtlasPropertiesCollapsed?: boolean,
  sectionToolsCollapsed?: boolean,
  sectionActionsCollapsed?: boolean,

  sectionsToolsCollapsed?: boolean,
  sectionsActionsCollapsed?: boolean,

  layerActionsCollapsed?: boolean,
  layersActionsCollapsed?: boolean,

  spritePropertiesCollapsed?: boolean,
  spriteExportPropertiesCollapsed?: boolean,
  spriteToolsCollapsed?: boolean,
  spritesExportPropertiesCollapsed?: boolean,
  spritesToolsCollapsed?: boolean,
};

type MaintenanceNodeRecord = {
  id: FigmaNodeId,
  name: string,
  pageName: string,
  keys: string[],
  isComponentSet: boolean,
  isAtlasSpriteComponent: boolean,
  isInSlice9Placeholder: boolean,
  isSection: boolean,
  atlasInstanceCount: number,
}

type UICollapseKey = {
  [Key in keyof UIData]: Key extends `${string}Collapsed` ? Key : never
}[keyof UIData]

type MaintenanceItemUIData = {
  id: FigmaNodeId,
  name: string,
  pageName: string,
  detail: string,
}

type MaintenanceLeftoverUIData = MaintenanceItemUIData & {
  key: string,
}

type MaintenanceReportUIData = {
  pageName: string,
  scannedCount: number,
  leftovers: MaintenanceLeftoverUIData[],
  orphanOverrideCount: number,
  bothNodeData: MaintenanceItemUIData[],
  unusedAtlases: MaintenanceItemUIData[],
  overriddenInstances: MaintenanceItemUIData[],
}

type PluginDataEntryUIData = {
  key: string,
  label: string,
  value: string,
  inherited: boolean,
}

type OverrideEntryUIData = {
  key: string,
  label: string,
  value: string,
  mainValue: string,
}

type LayerInspectionUIData = {
  id: FigmaNodeId,
  name: string,
  type: string,
  selectedCount: number,
  isInstance: boolean,
  entries: PluginDataEntryUIData[],
  overrides: OverrideEntryUIData[],
  hasBothNodeData: boolean,
}

type MaintenanceTargetData = {
  layerId?: FigmaNodeId,
  key?: string,
  keep?: "gui" | "gameObject",
}
