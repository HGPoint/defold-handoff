/**
 * Builds PSD layers from GUI nodes.
 * @packageDocumentation
 */

import { hasExportableLayer, hasGUITexture } from "utilities/gui";
import { ensurePSDLayer } from "utilities/psd";
import { convertPSDLayerName, convertPSDLayerPosition } from "utilities/psdConversion";

/**
 * Builds PSD layers from textured GUI nodes.
 * @param nodes - GUI nodes.
 * @param canvasSize - Canvas size.
 * @returns PSD layers.
 */
export function generatePSDLayerData(nodes: GUINodeData[], canvasSize: Vector4) {
  const slots = nodes.reduce((psdLayers: PSDLayerData[], node: GUINodeData, index: number, nodes: GUINodeData[]) => psdLayerDataReducer(psdLayers, node, nodes, canvasSize), []);
  return slots;
}

/**
 * Adds a PSD layer for a textured GUI node.
 * @param psdLayers - PSD layers so far.
 * @param node - GUI node.
 * @param nodes - All GUI nodes.
 * @param canvasSize - Canvas size.
 * @returns PSD layers.
 */
function psdLayerDataReducer(psdLayers: PSDLayerData[], node: GUINodeData, nodes: GUINodeData[], canvasSize: Vector4) {
  if (hasGUITexture(node) && hasExportableLayer(node)) {
    const name = convertPSDLayerName(node);
    const { x: left, y: top } = convertPSDLayerPosition(node, nodes, canvasSize);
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
