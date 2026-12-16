/**
 * PSD export types.
 * @packageDocumentation
 */

/**
 * PSD file prepared for export.
 */
type PSDData = {
  name: string,
  size: Vector4,
  layers: PSDLayerData[],
  filePath: string,
}

/**
 * PSD layer prepared for export.
 */
type PSDLayerData = {
  name: string,
  layer: SceneNode,
  left: number,
  top: number,
}

/**
 * PSD file with rendered layers.
 */
type SerializedPSDData = {
  name: string,
  size: Vector4,
  layers: SerializedPSDLayerData[],
  filePath: string,
}

/**
 * Rendered PSD layer.
 */
type SerializedPSDLayerData = {
  name: string,
  data: WithNull<Uint8Array>,
  left: number,
  top: number,
}

