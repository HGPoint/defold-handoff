/**
 * Renders PSD layers to images.
 * @packageDocumentation
 */

/**
 * Renders every layer of a PSD.
 * @param data - PSD data.
 * @returns PSD with rendered layers.
 */
export async function serializePSDData(data: PSDData): Promise<SerializedPSDData> {
  const { name, layers, filePath, size } = data;
  const serializedLayers = await serializePSDLayers(layers);
  const serializedData: SerializedPSDData = {
    name,
    size,
    layers: serializedLayers,
    filePath,
  };
  return serializedData;
}

/**
 * Renders PSD layers.
 * @param layers - PSD layers.
 * @returns Rendered layers.
 */
async function serializePSDLayers(layers: PSDLayerData[]): Promise<SerializedPSDLayerData[]> {
  const serializedLayers: SerializedPSDLayerData[] = [];
  for (const layer of layers) {
    const serializedLayer = await serializePSDLayer(layer);
    serializedLayers.push(serializedLayer);
  }
  return serializedLayers;
}

/**
 * Renders a PSD layer to PNG.
 * @param psdLayer - PSD layer.
 * @returns Rendered layer.
 */
async function serializePSDLayer(psdLayer: PSDLayerData): Promise<SerializedPSDLayerData> {
  const { name, left: x, top: y, layer } = psdLayer;
  const data = await layer.exportAsync({ format: "PNG" });
  const serializedLayer: SerializedPSDLayerData = {
    name,
    data,
    left: x,
    top: y,
  };
  return serializedLayer;
}
