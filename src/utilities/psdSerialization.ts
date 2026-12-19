/**
 * Renders PSD layers to images, optionally keeping text and effects editable.
 * @packageDocumentation
 */

import { isFigmaText } from "utilities/figma";
import { vector4 } from "utilities/math";
import { calculatePSDImageOffset, resolvePSDVisibleRegion } from "utilities/psdImageRegion";
import { isPSDRenderChanged, planPSDLayerStyle } from "utilities/psdLayerStyle";
import { convertPSDText } from "utilities/psdText";

/**
 * Text segment fields read from Figma.
 */
const PSD_TEXT_SEGMENT_FIELDS = [ "fontName", "fontSize", "fills", "letterSpacing", "lineHeight", "textDecoration", "textCase" ] as const;

/**
 * Export options that rasterize everything.
 */
const RASTERIZED_PSD_EXPORT_OPTIONS: PSDExportOptions = {
  textAsText: false,
  effectsAsLayerStyles: false,
};

/**
 * Renders every layer of a PSD.
 * @param data - PSD data.
 * @returns PSD with rendered layers.
 */
export async function serializePSDData(data: PSDData): Promise<SerializedPSDData> {
  const { name, layers, filePath, size } = data;
  const options = data.options ?? RASTERIZED_PSD_EXPORT_OPTIONS;
  const serializedLayers = await serializePSDLayers(layers, options);
  const droppedEffectCount = serializedLayers.reduce((total, layer) => total + layer.droppedEffectCount, 0);
  const serializedData: SerializedPSDData = {
    name,
    size,
    layers: serializedLayers.map((layer) => layer.serializedLayer),
    filePath,
    droppedEffectCount,
  };
  return serializedData;
}

/**
 * Renders PSD layers.
 * @param layers - PSD layers.
 * @param options - Export options.
 * @returns Rendered layers with the number of effects each lost.
 */
async function serializePSDLayers(layers: PSDLayerData[], options: PSDExportOptions) {
  const serializedLayers: { serializedLayer: SerializedPSDLayerData, droppedEffectCount: number }[] = [];
  for (const layer of layers) {
    const serializedLayer = await serializePSDLayer(layer, options);
    serializedLayers.push(serializedLayer);
  }
  return serializedLayers;
}

/**
 * Renders a PSD layer to PNG, with a text layer and layer style when the options ask for them.
 * @param psdLayer - PSD layer.
 * @param options - Export options.
 * @returns Rendered layer and the number of effects it lost.
 */
async function serializePSDLayer(psdLayer: PSDLayerData, options: PSDExportOptions) {
  const { name, left, top, layer } = psdLayer;
  const asText = options.textAsText && isFigmaText(layer);
  const convertsStyle = asText || options.effectsAsLayerStyles;
  const styleSource = extractPSDLayerStyleSource(layer);
  const plan = convertsStyle ? planPSDLayerStyle(styleSource, asText) : undefined;
  const rendered = plan && isPSDRenderChanged(plan, styleSource) ? await exportPSDLayerWithoutStyle(layer, plan) : await exportPSDLayerAsShown(layer);
  const imagePosition = calculatePSDImagePosition(layer, rendered.region, left, top);
  const textConversion = asText ? convertPSDTextLayer(layer, left, top) : undefined;
  const serializedLayer: SerializedPSDLayerData = {
    name,
    data: rendered.data,
    left: imagePosition.x,
    top: imagePosition.y,
    ...(plan?.effects ? { effects: plan.effects } : {}),
    ...(textConversion ? { text: textConversion.text, fillOpacity: textConversion.fillOpacity } : {}),
  };
  const droppedEffectCount = plan?.droppedCount ?? 0;
  return { serializedLayer, droppedEffectCount };
}

/**
 * Gets the box a layer's canvas position was calculated for: the render bounds for text sprites, the bounding box otherwise.
 * @param layer - Figma layer.
 * @returns Box, absolute, or null.
 */
function resolvePSDLayerBaseBox(layer: SceneNode): Rect | null {
  return isFigmaText(layer) ? layer.absoluteRenderBounds : layer.absoluteBoundingBox;
}

/**
 * Moves a layer's canvas position to where its rendered image starts, which differs from its box when ancestors clip it or effects spill out of it.
 * @param layer - Figma layer.
 * @param region - Region the image covers, absolute.
 * @param left - Canvas x of the layer's box.
 * @param top - Canvas y of the layer's box.
 * @returns Canvas position of the image, in whole pixels.
 */
function calculatePSDImagePosition(layer: SceneNode, region: Rect | null, left: number, top: number): Vector4 {
  const baseBox = resolvePSDLayerBaseBox(layer);
  const offset = region && baseBox ? calculatePSDImageOffset(region, baseBox) : vector4(0);
  const x = Math.round(left + offset.x);
  const y = Math.round(top + offset.y);
  return vector4(x, y, 0, 0);
}

/**
 * Gets a layer's render bounds: what it draws, effects included.
 * @param layer - Figma layer.
 * @returns Render bounds, absolute, or null.
 */
function resolvePSDRenderBounds(layer: SceneNode): Rect | null {
  return "absoluteRenderBounds" in layer ? layer.absoluteRenderBounds : null;
}

/**
 * Collects the bounds of a layer's ancestors that clip their content.
 * @param layer - Figma layer.
 * @returns Clip bounds, absolute, nearest first.
 */
function collectPSDClipRects(layer: SceneNode): Rect[] {
  const clipRects: Rect[] = [];
  let ancestor = layer.parent;
  while (ancestor && ancestor.type !== "PAGE" && ancestor.type !== "DOCUMENT") {
    const clips = "clipsContent" in ancestor && ancestor.clipsContent;
    const bounds = "absoluteBoundingBox" in ancestor ? ancestor.absoluteBoundingBox : null;
    if (clips && bounds) {
      clipRects.push(bounds);
    }
    ancestor = ancestor.parent;
  }
  return clipRects;
}

/**
 * Renders a layer as it appears in the design: Figma leaves out what clipping ancestors hide.
 * @param layer - Figma layer.
 * @returns PNG bytes, or null when nothing is visible, and the region they cover.
 */
async function exportPSDLayerAsShown(layer: SceneNode): Promise<PSDRenderedImageData> {
  const clipRects = collectPSDClipRects(layer);
  const renderBounds = resolvePSDRenderBounds(layer);
  const region = resolvePSDVisibleRegion(renderBounds, clipRects);
  const data = region ? await layer.exportAsync({ format: "PNG" }) : null;
  return { data, region };
}

/**
 * Converts a text layer to Photoshop text data.
 * @param layer - Text layer.
 * @param left - Canvas x of the rendered image.
 * @param top - Canvas y of the rendered image.
 * @returns Text layer data and fill opacity.
 */
function convertPSDTextLayer(layer: SceneNode, left: number, top: number) {
  const textLayer = layer as TextNode;
  const textSource = extractPSDTextSource(textLayer);
  const imageTopLeft = vector4(left, top, 0, 0);
  return convertPSDText(textSource, imageTopLeft);
}

/**
 * Reads a layer's effects and strokes into plain data.
 * @param layer - Figma layer.
 * @returns Layer style source.
 */
function extractPSDLayerStyleSource(layer: SceneNode): PSDLayerStyleSource {
  const effects = "effects" in layer ? layer.effects : [];
  const strokes = "strokes" in layer ? layer.strokes : [];
  const strokeWeight = "strokeWeight" in layer && typeof layer.strokeWeight === "number" ? layer.strokeWeight : null;
  const strokeAlign = "strokeAlign" in layer ? layer.strokeAlign : "CENTER";
  const hasDashes = "dashPattern" in layer && layer.dashPattern.length > 0;
  const [ [ a, c ], [ b, d ] ] = layer.absoluteTransform;
  return {
    effects,
    strokes,
    strokeWeight,
    strokeAlign,
    hasDashes,
    isText: isFigmaText(layer),
    linearTransform: [ a, b, c, d ],
  };
}

/**
 * Reads a text layer into plain data.
 * @param layer - Text layer.
 * @returns Text source.
 */
function extractPSDTextSource(layer: TextNode): PSDTextSource {
  const styledSegments = layer.getStyledTextSegments([ ...PSD_TEXT_SEGMENT_FIELDS ]);
  const segments = styledSegments.map(convertPSDTextSegmentSource);
  const renderBounds = layer.absoluteRenderBounds ?? layer.absoluteBoundingBox;
  const [ [ , , translationX ], [ , , translationY ] ] = layer.absoluteTransform;
  const renderBoundsTopLeft = renderBounds ? vector4(renderBounds.x, renderBounds.y, 0, 0) : vector4(translationX, translationY, 0, 0);
  return {
    characters: layer.characters,
    segments,
    horizontalAlignment: layer.textAlignHorizontal,
    autoResize: layer.textAutoResize,
    width: layer.width,
    height: layer.height,
    absoluteTransform: layer.absoluteTransform,
    renderBoundsTopLeft,
  };
}

/**
 * Copies a Figma text segment into plain data.
 * @param segment - Styled text segment.
 * @returns Text segment source.
 */
function convertPSDTextSegmentSource(segment: Pick<StyledTextSegment, "start" | "end" | typeof PSD_TEXT_SEGMENT_FIELDS[number]>): PSDTextSegmentSource {
  return {
    start: segment.start,
    end: segment.end,
    fontFamily: segment.fontName.family,
    fontStyle: segment.fontName.style,
    fontSize: segment.fontSize,
    fills: segment.fills,
    letterSpacing: segment.letterSpacing,
    lineHeight: segment.lineHeight,
    textDecoration: segment.textDecoration,
    textCase: segment.textCase,
  };
}

/**
 * Renders a layer without the effects and strokes that became a layer style, through a temporary copy placed where the layer is.
 * @param layer - Figma layer.
 * @param plan - Layer style plan.
 * @returns PNG bytes and the region they cover.
 */
async function exportPSDLayerWithoutStyle(layer: SceneNode, plan: PSDLayerStylePlan): Promise<PSDRenderedImageData> {
  const copy = layer.clone();
  try {
    figma.currentPage.appendChild(copy);
    copy.relativeTransform = layer.absoluteTransform;
    removePSDConvertedStyle(copy, plan);
    const region = resolvePSDRenderBounds(copy);
    const data = region ? await copy.exportAsync({ format: "PNG" }) : null;
    return { data, region };
  } finally {
    copy.remove();
  }
}

/**
 * Removes the converted effects and strokes from a temporary copy.
 * @param copy - Temporary layer copy.
 * @param plan - Layer style plan.
 */
function removePSDConvertedStyle(copy: SceneNode, plan: PSDLayerStylePlan) {
  if ("effects" in copy) {
    copy.effects = plan.keptEffects;
  }
  if ("strokes" in copy && !plan.keepStrokes) {
    copy.strokes = [];
  }
}
