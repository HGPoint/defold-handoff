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
