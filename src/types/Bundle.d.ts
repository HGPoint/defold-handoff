/**
 * Bundle types.
 * @packageDocumentation
 */

/**
 * Exported files grouped by kind.
 */
type BundleData = {
  gui?: SerializedGUIData[],
  gameObjects?: SerializedGameCollectionData[],
  atlases?: SerializedAtlasData[],
  sprites?: SerializedSpriteData[],
  spines?: SerializedSpineData[],
  psd?: SerializedPSDData[],
}

/**
 * Bundle layers split by kind.
 */
type BundleLayers = {
  gui: Exclude<ExportableLayer, SliceLayer>[],
  gameObjects: Exclude<ExportableLayer, SliceLayer>[],
}
