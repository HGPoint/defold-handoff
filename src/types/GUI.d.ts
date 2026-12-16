type GUIPackOptions = {
  textAsSprites: boolean,
  collapseEmpty: boolean,
  collapseTemplates: boolean,
  skipTargetScale?: boolean,
  skipTemplateFiles?: boolean,
  textureAtlasIds?: FigmaNodeId[],
}

type BundleExportOptions = {
  includeAtlases: boolean,
  usedSpritesOnly: boolean,
  vectorsAsSprites: boolean,
  writeTemplateFiles: boolean,
  textAsSprites: boolean,
  collapseTemplates: boolean,
}

type TemplateExportData = {
  exportedAt: string,
}

type GUINodeExportParameters = GUIPackOptions & {
  asTemplate: boolean,
}

type GUIExportPipelineData = {
  layer: ExportableLayer,
  parameters: GUINodeExportParameters,
}

type GUIVariantPipelineData = {
  layer: BoxLayer,
  options: GUINodeDataExportOptions,
}

type GUINodeDataExportOptions = GUINodeExportParameters & ExportHierarchyOptions & {
  layer: SceneNode,
  variantPrefix?: string,
  clones: GUINodeExportCloneData[],
}

type GUINodeExportCloneData = {
  cloneOf: ComponentNode,
  cloneInstance: InstanceNode,
}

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

type GUINodeExportMetaData = Partial<ExportableLayerData> & Partial<FigmaLayerGeometryData> & Partial<FigmaNodeIdentityData> & {
  text_case?: TextCase,
  texture_size?: Vector4,
  children?: GUINodeData[],
}

type GUINodeTechnicalData = GUINodeSettingsData & GUINodeExportMetaData

type GUINodeData = GUINodeDefoldData & GUINodeTechnicalData

type SerializedGUIData = SerializedFileData & {
  template?: boolean,
  templateName?: string,
  templatePath?: string,
}

type SerializedGUISchemeData = SerializedData
