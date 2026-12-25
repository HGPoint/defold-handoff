/**
 * Shared export types.
 * @packageDocumentation
 */

/**
 * Parent a layer is positioned relative to on export.
 */
type ExportParentData = {
  parentId: string,
  parentPivot: Pivot,
  parentSize: Vector4,
  parentTransform: TransformMatrix,
  parentScaleFactor: number,
}

/**
 * Options shared by hierarchical exports.
 */
type ExportHierarchyOptions = ExportParentData & {
  atRoot: boolean,
  namePrefix: string,
  forcedName?: string,
  inheritedOpacity?: number,
}

/**
 * Named serialized file content.
 */
type SerializedData = {
  name: string,
  data: string,
}

/**
 * Serialized file with an optional path.
 */
type SerializedFileData = SerializedData & {
  filePath?: string,
}

/**
 * Parent data needed to position a layer.
 */
type PositionExportOptions = Omit<ExportParentData, "parentId"> & { asTemplate?: boolean };

/**
 * Plugin data needed to position a layer.
 */
type PositionPluginData = WithNull<PluginGUINodeData | PluginGameObjectData>;

/**
 * Key of a vector component.
 */
type VectorComponent = "x" | "y" | "z" | "w"

/**
 * Rounds a vector for output.
 */
type VectorRounding = (vector: Vector4) => Vector4

/**
 * Builds a file's path inside an export archive from its name and folder.
 */
type ArchivePathGenerator = (name: string, filePath?: string) => string;

/**
 * File the UI saves through the browser download.
 */
type DownloadFileData = {
  fileName: string,
  blob: Blob,
}
