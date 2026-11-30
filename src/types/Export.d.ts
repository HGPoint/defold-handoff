/**
 * The export parent the layer is positioned relative to.
 */
type ExportParentData = {
  parentId: string,
  parentPivot: Pivot,
  parentSize: Vector4,
  parentTransform: TransformMatrix,
  parentScaleFactor: number,
}

/**
 * Options shared by every hierarchical (GUI node, game object) export.
 */
type ExportHierarchyOptions = ExportParentData & {
  atRoot: boolean,
  namePrefix: string,
  forcedName?: string,
}

type SerializedData = {
  name: string,
  data: string,
}

type SerializedFileData = SerializedData & {
  filePath?: string,
}
