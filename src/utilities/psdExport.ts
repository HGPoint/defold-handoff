/**
 * Builds PSD layers from GUI nodes.
 * @packageDocumentation
 */

import { hasExportableLayer, hasGUITexture } from "utilities/gui";
import { ensurePSDLayer } from "utilities/psd";
import { calculatePSDNodeWorldTransforms, convertPSDLayerName, convertPSDLayerPosition } from "utilities/psdConversion";

/**
 * Builds PSD layers from textured GUI nodes.
 * @param nodes - GUI nodes.
 * @param canvasSize - Canvas size.
 * @returns PSD layers.
 */
export function generatePSDLayerData(nodes: GUINodeData[], canvasSize: Vector4) {
  const worldTransforms = calculatePSDNodeWorldTransforms(nodes);
  const psdLayers = nodes.reduce((layers: PSDLayerData[], node: GUINodeData) => psdLayerDataReducer(layers, node, worldTransforms, canvasSize), []);
  return psdLayers;
}

/**
 * Adds a PSD layer for a textured GUI node.
 * @param psdLayers - PSD layers so far.
 * @param node - GUI node.
 * @param worldTransforms - World transforms of all GUI nodes.
 * @param canvasSize - Canvas size.
 * @returns PSD layers.
 */
function psdLayerDataReducer(psdLayers: PSDLayerData[], node: GUINodeData, worldTransforms: Record<string, TransformMatrix>, canvasSize: Vector4) {
  if (hasGUITexture(node) && hasExportableLayer(node)) {
    const name = convertPSDLayerName(node);
    const { x: left, y: top } = convertPSDLayerPosition(node, worldTransforms, canvasSize);
    const layer = ensurePSDLayer(node);
    const psdLayer: PSDLayerData = {
      name,
      left,
      top,
      layer,
    };
    psdLayers.push(psdLayer);
  }
  return psdLayers;
}
