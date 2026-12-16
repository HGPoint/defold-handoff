/**
 * Layer helpers shared by GUI and game objects.
 * @packageDocumentation
 */

import { generateContextData } from "utilities/context";

/**
 * Extracts layer data for a GUI node layer.
 * @param layer - GUI node layer to extract the context data for.
 * @returns Array of layers.
 */
export function extractLayerData(layer: ExportableLayer) {
  const context = generateContextData(layer);
  const layers = resolveLayers(context);
  return layers;
}

/**
 * Resolves the layer names from the context data.
 * @param context - Context data to resolve the layer names from.
 * @returns Array of layer names.
 */
function resolveLayers({ layers }: PluginContextData) {
  return layers.reduce(layerReducer, [] as string[]);
}

/**
 * Reducer that extracts the layer names from the layer data.
 * @param layers - Cumulative array of layer names.
 * @param layerData - Layer data to extract the name from.
 * @returns Updated array of layer names.
 */
function layerReducer(layers: string[], layerData: ProjectLayerData) {
  if (layerData.id === "DEFAULT") {
      return layers;
  }
  const { name } = layerData;
  return [ ...layers, name ];
}