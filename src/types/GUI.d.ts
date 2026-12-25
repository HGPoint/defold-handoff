/**
 * GUI and GUI node types.
 * @packageDocumentation
 */

/**
 * Options for packing GUI for export.
 */
type GUIPackOptions = {
  textAsSprites: boolean,
  collapseEmpty: boolean,
  collapseTemplates: boolean,
  skipTargetScale?: boolean,
  skipTemplateFiles?: boolean,
  textureAtlasIds?: FigmaNodeId[],
}

/**
 * Bundle export options chosen in the UI.
 */
type BundleExportOptions = {
  includeAtlases: boolean,
  usedSpritesOnly: boolean,
  vectorsAsSprites: boolean,
  writeTemplateFiles: boolean,
  textAsSprites: boolean,
  collapseTemplates: boolean,
}

/**
 * Record of a template export.
 */
type TemplateExportData = {
  exportedAt: string,
}

/**
 * Parameters for exporting a GUI node.
 */
type GUINodeExportParameters = GUIPackOptions & {
  asTemplate: boolean,
}

/**
 * Input of the GUI export pipeline.
 */
type GUIExportPipelineData = {
  layer: ExportableLayer,
  parameters: GUINodeExportParameters,
}

/**
 * Input of the GUI variant pipeline.
 */
type GUIVariantPipelineData = {
  layer: BoxLayer,
  options: GUINodeDataExportOptions,
}

/**
 * Options for exporting GUI node data.
 */
type GUINodeDataExportOptions = GUINodeExportParameters & ExportHierarchyOptions & {
  layer: SceneNode,
  variantPrefix?: string,
  clones: GUINodeExportCloneData[],
}

/**
 * Cloneable component and the instance it was cloned from.
 */
type GUINodeExportCloneData = {
  cloneOf: ComponentNode,
  cloneInstance: InstanceNode,
}

/**
 * GUI prepared for export.
 */
type GUIData = {
  name: string,
  gui: GUIDefoldData,
  nodes: GUINodeData[],
  size: Vector4
  filePath: string,
  asTemplate: boolean,
  targetScaleRatio: number,
  textures?: TextureResourceData,
  fonts?: FontData,
  layers?: LayerData,
  spines?: SpineResourceData,
}

/**
 * GUI node settings stored on a layer.
 */
type GUINodeSettingsData = {
  exclude: boolean,
  screen: boolean,
  skip: boolean,
  fixed: boolean,
  cloneable: boolean,
  inferred: boolean,
  export_variants: string,
  scale_factor: number,
  path: string,
  template: boolean,
  template_path: string,
  template_name: string,
  script: boolean,
  script_path: string,
  script_name: string,
  wrapper: boolean,
  wrapper_padding: Vector4,
  replace_template: boolean,
  replace_template_name: string,
  replace_template_path: string,
  replace_spine: boolean,
  replace_spine_name: string,
  replace_spine_path: string,
  replace_spine_default_animation: string,
  replace_spine_skin: string,
  text_as_sprite: boolean,
}

/**
 * Export-only GUI node metadata.
 */
type GUINodeExportMetaData = Partial<ExportableLayerData> & Partial<FigmaLayerGeometryData> & Partial<FigmaNodeIdentityData> & {
  text_case?: TextCase,
  texture_size?: Vector4,
  fill_alpha?: number,
  layer_opacity?: number,
  children?: GUINodeData[],
}

/**
 * Non-Defold GUI node data.
 */
type GUINodeTechnicalData = GUINodeSettingsData & GUINodeExportMetaData

/**
 * GUI node prepared for export.
 */
type GUINodeData = GUINodeDefoldData & GUINodeTechnicalData

/**
 * GUI file, possibly a template.
 */
type SerializedGUIData = SerializedFileData & {
  template?: boolean,
  templateName?: string,
  templatePath?: string,
}

/**
 * GUI scheme code.
 */
type SerializedGUISchemeData = SerializedData

/**
 * Parent data used to position the copied node.
 */
type GUICopyPlacementOptions = Omit<ExportParentData, "parentId"> & { asTemplate: boolean };

/**
 * Raw GUI node plugin data of an instance, captured to be restored exactly.
 */
type GUINodeDataSnapshot = {
  instanceData: string,
  overridesData: string,
};
