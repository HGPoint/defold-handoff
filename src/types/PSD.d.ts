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
  options?: PSDExportOptions,
}

/**
 * What a PSD export keeps editable instead of rasterizing.
 */
type PSDExportOptions = {
  textAsText: boolean,
  effectsAsLayerStyles: boolean,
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
  droppedEffectCount?: number,
}

/**
 * Rendered PSD layer.
 */
type SerializedPSDLayerData = {
  name: string,
  data: WithNull<Uint8Array>,
  left: number,
  top: number,
  text?: PSDTextData,
  effects?: PSDLayerEffectsData,
  fillOpacity?: number,
}

/**
 * Photoshop text layer with the fill opacity it needs.
 */
type PSDTextConversionData = {
  text: PSDTextData,
  fillOpacity: number,
}

/**
 * Rendered layer image and the absolute region it covers.
 */
type PSDRenderedImageData = {
  data: Uint8Array | null,
  region: Rect | null,
}

/**
 * Photoshop text layer data, as ag-psd writes it.
 */
type PSDTextData = import("ag-psd").LayerTextData;

/**
 * Photoshop layer style, as ag-psd writes it.
 */
type PSDLayerEffectsData = import("ag-psd").LayerEffectsInfo;

/**
 * Photoshop blend mode name.
 */
type PSDBlendMode = import("ag-psd").BlendMode;

/**
 * Photoshop layer style effect color with its opacity.
 */
type PSDEffectColorData = {
  color: { r: number, g: number, b: number },
  opacity: number,
}

/**
 * Plain copy of a Figma layer's effects and strokes, read before conversion.
 */
type PSDLayerStyleSource = {
  effects: readonly Effect[],
  strokes: readonly Paint[],
  strokeWeight: number | null,
  strokeAlign: "CENTER" | "INSIDE" | "OUTSIDE",
  hasDashes: boolean,
  isText: boolean,
  linearTransform: PSDLinearTransform,
}

/**
 * Linear part of a Figma absolute transform, y-down: [a, b, c, d] of [[a, c, tx], [b, d, ty]].
 */
type PSDLinearTransform = [number, number, number, number];

/**
 * Converted layer style and what must stay in the rendered image.
 */
type PSDLayerStylePlan = {
  effects?: PSDLayerEffectsData,
  keptEffects: Effect[],
  keepStrokes: boolean,
  droppedCount: number,
}

/**
 * Plain copy of a Figma text layer, read before conversion.
 */
type PSDTextSource = {
  characters: string,
  segments: PSDTextSegmentSource[],
  horizontalAlignment: "LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED",
  autoResize: "NONE" | "WIDTH_AND_HEIGHT" | "HEIGHT" | "TRUNCATE",
  width: number,
  height: number,
  absoluteTransform: Transform,
  renderBoundsTopLeft: Vector4,
}

/**
 * One run of characters with the same style in a Figma text layer.
 */
type PSDTextSegmentSource = {
  start: number,
  end: number,
  fontFamily: string,
  fontStyle: string,
  fontSize: number,
  fills: readonly Paint[],
  letterSpacing: LetterSpacing,
  lineHeight: LineHeight,
  textDecoration: TextDecoration,
  textCase: TextCase,
}


/**
 * Bytes to insert into a PSD file at an offset.
 */
type PSDByteInsertion = {
  offset: number,
  count: number,
}

/**
 * Length field to overwrite in a PSD file.
 */
type PSDLengthUpdate = {
  offset: number,
  value: number,
}

/**
 * Changes that pad a PSD file's layer blocks.
 */
type PSDPaddingPlan = {
  insertions: PSDByteInsertion[],
  lengthUpdates: PSDLengthUpdate[],
}
