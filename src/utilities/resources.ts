/**
 * Downloads exported resources in the UI.
 * @packageDocumentation
 */

import type { Layer, Psd } from "ag-psd";
import { writePsd } from "ag-psd";
import { archiveBundle, archivePSD, archiveSpineBundle, archiveSprites } from "utilities/archive";
import { checkMeaningfulArray } from "utilities/array";
import { createBlob } from "utilities/blob";
import copyOnClipboard from "utilities/clipboard";
import download from "utilities/download";
import { generateAtlasesFileName, generateBundleFileName, generateGameCollectionFileName, generateGameCollectionsFileName, generateGUIFileName, generateGUINodesFileName, generatePSDFileName, generatePSDFilesFileName, generateSpinesFileName, generateSpritesFileName, sanitizeGUIFileName } from "utilities/path";

/**
 * Checks whether the bundle data contains valid data for export.
 * @param bundle - Bundle data to check.
 * @returns Whether the bundle data contains valid data for export.
 */
export function isBundleData(bundle?: BundleData): bundle is BundleData {
  return !!bundle &&
    (
      "gui" in bundle ||
      "gameObjects" in bundle ||
      "atlases" in bundle ||
      "sprites" in bundle ||
      "spines" in bundle ||
      "psd" in bundle
    );
}

/**
 * Checks whether the serialized GUI data is valid for export.
 * @param gui - Serialized GUI data to check.
 * @returns Whether the serialized GUI data is valid for export.
 */
function isSerializedGUIData(gui?: SerializedGUIData[]): gui is SerializedGUIData[] {
  return checkMeaningfulArray(gui);
}

/**
 * Checks whether the serialized game collection data is valid for export.
 * @param gameObjects - Serialized game collection data to check.
 * @returns Whether the serialized game collection data is valid for export.
 */
function isSerializedGameCollectionData(gameObjects?: SerializedGameCollectionData[]): gameObjects is SerializedGameCollectionData[] {
  return checkMeaningfulArray(gameObjects);
}

/**
 * Checks whether the serialized atlas data is valid for export.
 * @param atlases - Serialized atlas data to check.
 * @returns Whether the serialized atlas data is valid for export.
 */
function isSerializedAtlasData(atlases?: SerializedAtlasData[]): atlases is SerializedAtlasData[] {
  return checkMeaningfulArray(atlases);
}

/**
 * Checks whether a value is a non-empty list of Spine files.
 * @param spines - Value to check.
 * @returns Whether it holds Spine files.
 */
function isSerializedSpineData(spines?: SerializedSpineData[]): spines is SerializedSpineData[] {
  return checkMeaningfulArray(spines);
}

/**
 * Checks whether a value is a non-empty list of PSD files.
 * @param psd - Value to check.
 * @returns Whether it holds PSD files.
 */
function isSerializedPSDData(psd?: SerializedPSDData[]): psd is SerializedPSDData[] {
  return checkMeaningfulArray(psd);
}

/**
 * Downloads a bundle as a zip file.
 * @param data - Message payload with the bundle and project.
 */
export async function exportBundle({ bundle, project }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { gui, gameObjects } = bundle;
    if (project && (isSerializedGUIData(gui) || isSerializedGameCollectionData(gameObjects))) {
      const fileName = generateBundleFileName(bundle);
      const blob = await archiveBundle(bundle, project);
      download(blob, fileName);
    }
  }
}

/**
 * Downloads exported atlases as a zip file.
 * @param data - Message payload with the bundle and project.
 */
export async function exportAtlases({ bundle, project }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { atlases } = bundle;
    if (project && isSerializedAtlasData(atlases)) {
      const fileName = generateAtlasesFileName(atlases);
      const blob = await archiveBundle(bundle, project);
      download(blob, fileName);
    }
  }
}

/**
 * Downloads exported sprites as a zip file.
 * @param data - Message payload with the bundle and project.
 */
export async function exportSprites({ bundle }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { atlases } = bundle;
    if (isSerializedAtlasData(atlases)) {
      const fileName = generateSpritesFileName(atlases);
      const blob = await archiveSprites(bundle);
      download(blob, fileName);
    }
  }
}

/**
 * Downloads Spine files as a zip file.
 * @param data - Message payload with the bundle.
 */
export async function exportSpines({ bundle }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { spines } = bundle;
    if (isSerializedSpineData(spines)) {
      const fileName = generateSpinesFileName(spines);
      const blob = await archiveSpineBundle(bundle);
      download(blob, fileName);
    }
  }
}

/**
 * Downloads PSD files, zipped if there are several.
 * @param data - Message payload with the bundle.
 */
export async function exportPSD({ bundle }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { psd } = bundle;
    if (isSerializedPSDData(psd)) {
      if (psd && psd.length) {
        if (psd.length > 1) {
          await exportPSDFiles(psd);
        } else {
          await exportPSDFile(psd);
        }
      }
    }
  }
}

/**
 * Downloads PSD files as a zip file.
 * @param data - PSD files.
 */
export async function exportPSDFiles(data: SerializedPSDData[]) {
  const fileName = generatePSDFilesFileName(data);
  const psdFiles = await createPSDFiles(data);
  const blob = await archivePSD(psdFiles);
  download(blob, fileName);
}

/**
 * Downloads a PSD file.
 * @param data - PSD files; only the first is used.
 */
export async function exportPSDFile(data: SerializedPSDData[]) {
  const [ psd ] = data;
  const psdFile = await createPSDFile(psd);
  const { fileName, buffer } = psdFile;
  const blob = createBlob(buffer);
  download(blob, fileName);
}

/**
 * Downloads GUI files, zipped if there are several.
 * @param data - Plugin message payload.
 */
export async function exportGUI(data: PluginMessagePayload) {
  const { bundle } = data;
  if (isBundleData(bundle)) {
    const { gui } = bundle;
    if (gui && gui.length) {
      if (gui.length > 1) {
        await exportGUINodes(data);
      } else {
        exportGUINode(data);
      }
    }
  }
}

/**
 * Downloads GUI files as a zip file.
 * @param data - Message payload with the bundle and project.
 */
export async function exportGUINodes({ bundle, project }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { gui } = bundle;
    if (project && isSerializedGUIData(gui)) {
      const fileName = generateGUINodesFileName(gui);
      const blob = await archiveBundle(bundle, project);
      download(blob, fileName);
    }
  }
}

/**
 * Exports the GUI component as a single gui file and triggers a download.
 * @param bundle - Bundle data.
 */
export function exportGUINode({ bundle }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { gui } = bundle;
    if (isSerializedGUIData(gui)) {
      const [ guiNode ] = gui;
      const { name: guiNodeName } = guiNode;
      const sanitizedGUIName = sanitizeGUIFileName(guiNodeName);
      const fileName = generateGUIFileName(sanitizedGUIName);
      const blob = createBlob(guiNode.data);
      download(blob, fileName);
    }
  }
}

/**
 * Downloads game collections, zipped if there are several.
 * @param data - Plugin message payload.
 */
export async function exportGameCollection(data: PluginMessagePayload) {
  const { bundle } = data;
  if (isBundleData(bundle)) {
    const { gameObjects } = bundle;
    if (gameObjects) {
      if (gameObjects.length > 1) {
        await exportGameObjects(data);
      } else if (gameObjects.length === 1) {
        exportGameObject(data);
      }
    }
  }
}

/**
 * Downloads game collections as a zip file.
 * @param data - Message payload with the bundle and project.
 */
export async function exportGameObjects({ bundle, project }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { gameObjects } = bundle;
    if (project && isSerializedGameCollectionData(gameObjects)) {
      const fileName = generateGameCollectionsFileName(gameObjects);
      const blob = await archiveBundle(bundle, project);
      download(blob, fileName);
    }
  }
}

/**
 * Exports the game collection as a single collection file and triggers a download.
 * @param bundle - Bundle data.
 */
export function exportGameObject({ bundle }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { gameObjects } = bundle;
    if (isSerializedGameCollectionData(gameObjects)) {
      const [gameObject] = gameObjects;
      const { name: gameObjectName } = gameObject;
      const sanitizedGameObjectName = sanitizeGUIFileName(gameObjectName);
      const fileName = generateGameCollectionFileName(sanitizedGameObjectName);
      const blob = createBlob(gameObject.data);
      download(blob, fileName);
    }
  }
}

/**
 * Copies the serialized gui node to the clipboard.
 * @param bundle - Bundle data.
 */
export function copyGUI({ bundle }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { gui } = bundle;
    if (isSerializedGUIData(gui)) {
      const [ guiNode ] = gui;
      const success = copyOnClipboard(guiNode.data);
      if (!success) {
        window.postMessage({ stateMessage: { type: "updateClipboardState", data: guiNode.data } }, "*");
      }
    }
  }
}

/**
 * Copies the GUI scheme boilerplate Lua code on the clipboard.
 * @param scheme - Extracted scheme.
 */
export function copyGUIScheme({ scheme }: PluginMessagePayload) {
  if (scheme) {
    const success = copyOnClipboard(scheme);
    if (!success) {
      window.postMessage({ stateMessage: { type: "updateClipboardState", data: scheme } }, "*");
    }
  }
}

/**
 * Copies the serialized game object to the clipboard.
 * @param bundle - Bundle data.
 */
export function copyGameObjects({ bundle }: PluginMessagePayload) {
  if (isBundleData(bundle)) {
    const { gameObjects } = bundle;
    if (isSerializedGameCollectionData(gameObjects)) {
      const [gameObject] = gameObjects;
      const success = copyOnClipboard(gameObject.data);
      if (!success) {
        window.postMessage({ stateMessage: { type: "updateClipboardState", data: gameObject.data } }, "*");
      }
    }
  }
}

/**
 * Encodes PSD files.
 * @param files - PSD data.
 * @returns Encoded PSD files.
 */
function createPSDFiles(files: SerializedPSDData[]) {
  const psdFiles = files.map(createPSDFile);
  return Promise.all(psdFiles);
}

/**
 * Encodes a PSD file.
 * @param psd - PSD data.
 * @returns File name and bytes.
 */
async function createPSDFile({ layers, name, size }: SerializedPSDData) {
  const { x: width, y: height } = size;
  const sanitizedGUIName = sanitizeGUIFileName(name);
  const fileName = generatePSDFileName(sanitizedGUIName);
  const children = await createPSDLayers(layers);
  const psdFile: Psd = {
    children,
    width,
    height
  };
  const buffer = writePsd(psdFile);
  return { fileName, buffer };
}

/**
 * Converts rendered layers to PSD layers.
 * @param layers - Rendered layers.
 * @returns PSD layers.
 */
async function createPSDLayers(layers: SerializedPSDLayerData[]) {
  const psdLayers = [];
  for (const layer of layers) {
    const psdLayer = await createPSDLayer(layer);
    if (psdLayer) {
      psdLayers.push(psdLayer);
    }
  }
  return psdLayers;
}

/**
 * Converts a rendered layer to a PSD layer.
 * @param layer - Rendered layer.
 * @returns PSD layer, or undefined without image data.
 */
async function createPSDLayer(layer: SerializedPSDLayerData) {
  const { data } = layer;
  if (data) {
    const { name, top, left } = layer;
    const imageData = await convertUint8ArrayToImageData(data);
    if (imageData) {
      const psdLayer: Layer = {
        name,
        top,
        left,
        imageData
      };
      return psdLayer;
    }
  }
  return null;
}

/**
 * Decodes PNG bytes to image data.
 * @param data - PNG bytes.
 * @returns Image data, or null.
 */
async function convertUint8ArrayToImageData(data: Uint8Array) {
  const arrayBufferData = new Uint8Array(data);
  const blob = new Blob([arrayBufferData], { type: "image/png" });
  const imageBitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context) {
    canvas.width = imageBitmap.width;
    canvas.height = imageBitmap.height;
    context.drawImage(imageBitmap, 0, 0);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  }
  return null;
}
