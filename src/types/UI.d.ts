/**
 * UI state and Maintenance Mode types.
 * @packageDocumentation
 */

/**
 * UI mode the plugin was launched in.
 */
type UIMode = "developer" | "designer" | "game-designer" | "maintenance";

/**
 * UI state.
 */
type UIData = {
  mode: UIMode,
  collapsed: boolean,
  slice9EditorShown: boolean,
  bundleExportOptions?: BundleExportOptions,
  bundleExportCollapsed?: boolean,
  slice9TrimCollapsed?: boolean,

  guiNodePropertiesCollapsed?: boolean,
  guiNodeSpecialPropertiesCollapsed?: boolean,
  guiNodeLayoutCollapsed?: boolean,
  guiNodeAtlasCollapsed?: boolean,
  guiNodeComponentsCollapsed?: boolean,
  guiNodeRemoveCollapsed?: boolean,
  guiNodeActionsCollapsed?: boolean,

  gameObjectPropertiesCollapsed?: boolean,
  gameObjectSpecialPropertiesCollapsed?: boolean,
  gameObjectComponentsCollapsed?: boolean,
  gameObjectAtlasCollapsed?: boolean,
  gameObjectRemoveCollapsed?: boolean,
  gameObjectActionsCollapsed?: boolean,

  gameObjectsComponentsCollapsed?: boolean,

  gameObjectsAtlasCollapsed?: boolean,

  gameObjectsRemoveCollapsed?: boolean,
  gameObjectsActionsCollapsed?: boolean,

  guiNodesComponentsCollapsed?: boolean,

  guiNodesAtlasCollapsed?: boolean,

  guiNodesRemoveCollapsed?: boolean,
  guiNodesActionsCollapsed?: boolean,

  atlasPropertiesCollapsed?: boolean,
  atlasToolsCollapsed?: boolean,
  atlasActionsCollapsed?: boolean,

  atlasesToolsCollapsed?: boolean,
  atlasesActionsCollapsed?: boolean,

  sectionGUIPropertiesCollapsed?: boolean,
  sectionAtlasPropertiesCollapsed?: boolean,
  sectionToolsCollapsed?: boolean,
  sectionRemoveCollapsed?: boolean,
  sectionActionsCollapsed?: boolean,

  sectionsToolsCollapsed?: boolean,

  sectionsRemoveCollapsed?: boolean,
  sectionsActionsCollapsed?: boolean,

  layerActionsCollapsed?: boolean,
  layersActionsCollapsed?: boolean,

  spritePropertiesCollapsed?: boolean,
  spriteExportPropertiesCollapsed?: boolean,
  spriteToolsCollapsed?: boolean,
  spritesExportPropertiesCollapsed?: boolean,
  spritesToolsCollapsed?: boolean,
};

/**
 * Layer found by a Maintenance Mode scan.
 */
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

/**
 * Key of a UI collapse flag.
 */
type UICollapseKey = {
  [Key in keyof UIData]-?: Key extends `${string}Collapsed` ? Key : never
}[keyof UIData]

/**
 * Layer listed in a scan report.
 */
type MaintenanceItemUIData = {
  id: FigmaNodeId,
  name: string,
  pageName?: string,
  detail: string,
}

/**
 * Leftover plugin data listed in a scan report.
 */
type MaintenanceLeftoverUIData = MaintenanceItemUIData & {
  key: string,
}

/**
 * Maintenance Mode scan report.
 */
type MaintenanceReportUIData = {
  pageName: string,
  scannedCount: number,
  leftovers: MaintenanceLeftoverUIData[],
  orphanOverrideCount: number,
  bothNodeData: MaintenanceItemUIData[],
  unusedAtlases: MaintenanceItemUIData[],
  overriddenInstances: MaintenanceItemUIData[],
}

/**
 * Kind of files an export check looks at.
 */
type ExportCheckTarget = "gui" | "gameCollection";

/**
 * What the checked export turns into sprites by itself.
 */
type ExportCheckOptions = {
  graphicsAsSprites?: boolean,
  textAsSprites?: boolean,
}

/**
 * Kind of problem an export check finds.
 */
type ExportProblemKind = "shape" | "visuals" | "mask" | "text" | "font" | "blend" | "opacity" | "excludedSprite" | "id";

/**
 * Layer listed in an export check report.
 */
type ExportProblemItemUIData = {
  id: FigmaNodeId,
  name: string,
  detail: string,
}

/**
 * Problem found by an export check.
 */
type ExportProblemData = ExportProblemItemUIData & {
  kind: ExportProblemKind,
}

/**
 * Problems of one kind.
 */
type ExportProblemGroupUIData = {
  kind: ExportProblemKind,
  title: string,
  note: string,
  items: ExportProblemItemUIData[],
}

/**
 * Export check report.
 */
type ExportCheckReportUIData = {
  names: string,
  groups: ExportProblemGroupUIData[],
}

/**
 * Plugin data entry shown in Maintenance Mode.
 */
type PluginDataEntryUIData = {
  key: string,
  label: string,
  value: string,
  inherited: boolean,
}

/**
 * Instance override shown in Maintenance Mode.
 */
type OverrideEntryUIData = {
  key: string,
  label: string,
  value: string,
  mainValue: string,
}

/**
 * Selected layer's plugin data shown in Maintenance Mode.
 */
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

/**
 * Target of a Maintenance Mode action.
 */
type MaintenanceTargetData = {
  layerId?: FigmaNodeId,
  key?: string,
  keep?: "gui" | "gameObject",
}

/**
 * What is selected, as shown in the top bar; the detail names the kind of a single layer.
 */
type SelectionSummaryData = {
  title: string,
  detail: string,
}
