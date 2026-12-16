/**
 * PSD export helpers and pipeline.
 * @packageDocumentation
 */

import config from "config/config.json";
import { isFigmaBox, isFigmaText } from "utilities/figma";
import { hasGUITexture } from "utilities/gui";
import { addValueToVector, isZeroVector } from "utilities/math";
import { serializePSDData } from "utilities/psdSerialization";
import { findSlice9PlaceholderLayer } from "utilities/slice9";

/**
 * Pipeline that renders PSD layers.
 */
export const PSD_SERIALIZATION_PIPELINE: TransformPipeline<PSDData, SerializedPSDData> = {
  transform: serializePSDData,
};

/**
 * Gets the PSD file path; currently empty.
 * @returns File path.
 */
export function resolvePSDFilePath() {
  return "";
}

/**
 * Gets the PSD canvas size: the GUI size plus padding.
 * @param guiData - GUI data.
 * @returns Canvas size.
 */
export function resolvePSDFileSize(guiData: GUIData) {
  const { size } = guiData;
  const { psdPadding } = config;
  const canvasSize = addValueToVector(size, psdPadding);
  return canvasSize;
}

/**
 * Gets the layer to render for a node, using the slice 9 placeholder if it has one.
 * @param node - GUI node.
 * @returns Layer to render.
 */
export function ensurePSDLayer(node: GUINodeData & { exportable_layer: ExportableLayer }) {
  const { exportable_layer: layer, slice9 } = node;
  if (layer && isFigmaBox(layer) && slice9 && !isZeroVector(slice9)) {
    const placeholderLayer = findSlice9PlaceholderLayer(layer);
    if (placeholderLayer) {
      return placeholderLayer;
    }
  }
  return layer;
}

/**
 * Gets a PSD layer's size, using the texture size for text sprites.
 * @param node - GUI node.
 * @returns Size.
 */
export function resolvePSDLayerSize(node: GUINodeData & { exportable_layer: ExportableLayer }) {
  const { size, exportable_layer: layer } = node;
  if (layer && isFigmaText(layer) && hasGUITexture(node)) {
    const { texture_size: textureSize } = node;
    return textureSize;
  }
  return size;
}
