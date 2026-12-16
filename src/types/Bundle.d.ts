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