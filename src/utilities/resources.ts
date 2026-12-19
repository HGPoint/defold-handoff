/**
 * Prepares exported resources as files to download in the UI.
 * @packageDocumentation
 */

import type { Layer, Psd } from "ag-psd";
import { writePsd } from "ag-psd";
import { archiveBundle, archivePSD, archiveSpineBundle, archiveSprites } from "utilities/archive";
import { checkMeaningfulArray } from "utilities/array";
import { createBlob } from "utilities/blob";
import copyOnClipboard from "utilities/clipboard";
import { generateAtlasesFileName, generateBundleFileName, generateGameCollectionFileName, generateGameCollectionsFileName, generateGUIFileName, generateGUINodesFileName, generatePSDFileName, generatePSDFilesFileName, generateSpinesFileName, generateSpritesFileName, sanitizeGUIFileName } from "utilities/path";
import { padPSDLayerBlocks } from "utilities/psdPadding";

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
 * Prepares a bundle as a zip file.
 * @param data - Message payload with the bundle and project.
 * @returns Files to download; empty without a bundle.
 */
export async function prepareBundleDownloads({ bundle, project }: PluginMessagePayload): Promise<DownloadFileData[]> {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { gui, gameObjects } = bundle;
    if (project && (isSerializedGUIData(gui) || isSerializedGameCollectionData(gameObjects))) {
      const fileName = generateBundleFileName(bundle);
      const blob = await archiveBundle(bundle, project);
      files = [ { fileName, blob } ];
    }
  }
  return files;
}

/**
 * Prepares exported atlases as a zip file.
 * @param data - Message payload with the bundle and project.
 * @returns Files to download; empty without atlases.
 */
export async function prepareAtlasesDownloads({ bundle, project }: PluginMessagePayload): Promise<DownloadFileData[]> {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { atlases } = bundle;
    if (project && isSerializedAtlasData(atlases)) {
      const fileName = generateAtlasesFileName(atlases);
      const blob = await archiveBundle(bundle, project);
      files = [ { fileName, blob } ];
    }
  }
  return files;
}

/**
 * Prepares exported sprites as a zip file.
 * @param data - Message payload with the bundle.
 * @returns Files to download; empty without sprites.
 */
export async function prepareSpritesDownloads({ bundle }: PluginMessagePayload): Promise<DownloadFileData[]> {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { atlases } = bundle;
    if (isSerializedAtlasData(atlases)) {
      const fileName = generateSpritesFileName(atlases);
      const blob = await archiveSprites(bundle);
      files = [ { fileName, blob } ];
    }
  }
  return files;
}

/**
 * Prepares Spine files as a zip file.
 * @param data - Message payload with the bundle.
 * @returns Files to download; empty without Spine files.
 */
export async function prepareSpinesDownloads({ bundle }: PluginMessagePayload): Promise<DownloadFileData[]> {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { spines } = bundle;
    if (isSerializedSpineData(spines)) {
      const fileName = generateSpinesFileName(spines);
      const blob = await archiveSpineBundle(bundle);
      files = [ { fileName, blob } ];
    }
  }
  return files;
}

/**
 * Prepares PSD files, zipped if there are several.
 * @param data - Message payload with the bundle.
 * @returns Files to download; empty without PSD files.
 */
export async function preparePSDDownloads({ bundle }: PluginMessagePayload): Promise<DownloadFileData[]> {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { psd } = bundle;
    if (isSerializedPSDData(psd)) {
      files = psd.length > 1 ? await preparePSDArchiveDownloads(psd) : await preparePSDFileDownloads(psd);
    }
  }
  return files;
}

/**
 * Prepares PSD files as a zip file.
 * @param data - PSD files.
 * @returns Zip file to download.
 */
export async function preparePSDArchiveDownloads(data: SerializedPSDData[]): Promise<DownloadFileData[]> {
  const fileName = generatePSDFilesFileName(data);
  const psdFiles = await createPSDFiles(data);
  const blob = await archivePSD(psdFiles);
  return [ { fileName, blob } ];
}

/**
 * Prepares a PSD file.
 * @param data - PSD files; only the first is used.
 * @returns PSD file to download.
 */
export async function preparePSDFileDownloads(data: SerializedPSDData[]): Promise<DownloadFileData[]> {
  const [ psd ] = data;
  const psdFile = await createPSDFile(psd);
  const { fileName, buffer } = psdFile;
  const blob = createBlob(buffer);
  return [ { fileName, blob } ];
}

/**
 * Prepares GUI files, zipped if there are several.
 * @param data - Plugin message payload.
 * @returns Files to download; empty without GUI files.
 */
export async function prepareGUIDownloads(data: PluginMessagePayload): Promise<DownloadFileData[]> {
  const { bundle } = data;
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { gui } = bundle;
    if (gui && gui.length) {
      files = gui.length > 1 ? await prepareGUIArchiveDownloads(data) : prepareGUIFileDownloads(data);
    }
  }
  return files;
}

/**
 * Prepares GUI files as a zip file.
 * @param data - Message payload with the bundle and project.
 * @returns Files to download; empty without GUI files.
 */
export async function prepareGUIArchiveDownloads({ bundle, project }: PluginMessagePayload): Promise<DownloadFileData[]> {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { gui } = bundle;
    if (project && isSerializedGUIData(gui)) {
      const fileName = generateGUINodesFileName(gui);
      const blob = await archiveBundle(bundle, project);
      files = [ { fileName, blob } ];
    }
  }
  return files;
}

/**
 * Prepares the first GUI file as a single gui file.
 * @param data - Message payload with the bundle.
 * @returns Files to download; empty without GUI files.
 */
export function prepareGUIFileDownloads({ bundle }: PluginMessagePayload): DownloadFileData[] {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { gui } = bundle;
    if (isSerializedGUIData(gui)) {
      const [ guiNode ] = gui;
      const { name: guiNodeName } = guiNode;
      const sanitizedGUIName = sanitizeGUIFileName(guiNodeName);
      const fileName = generateGUIFileName(sanitizedGUIName);
      const blob = createBlob(guiNode.data);
      files = [ { fileName, blob } ];
    }
  }
  return files;
}

/**
 * Prepares game collections, zipped if there are several.
 * @param data - Plugin message payload.
 * @returns Files to download; empty without game collections.
 */
export async function prepareGameCollectionDownloads(data: PluginMessagePayload): Promise<DownloadFileData[]> {
  const { bundle } = data;
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { gameObjects } = bundle;
    if (gameObjects && gameObjects.length) {
      files = gameObjects.length > 1 ? await prepareGameCollectionArchiveDownloads(data) : prepareGameCollectionFileDownloads(data);
    }
  }
  return files;
}

/**
 * Prepares game collections as a zip file.
 * @param data - Message payload with the bundle and project.
 * @returns Files to download; empty without game collections.
 */
export async function prepareGameCollectionArchiveDownloads({ bundle, project }: PluginMessagePayload): Promise<DownloadFileData[]> {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { gameObjects } = bundle;
    if (project && isSerializedGameCollectionData(gameObjects)) {
      const fileName = generateGameCollectionsFileName(gameObjects);
      const blob = await archiveBundle(bundle, project);
      files = [ { fileName, blob } ];
    }
  }
  return files;
}

/**
 * Prepares the first game collection as a single collection file.
 * @param data - Message payload with the bundle.
 * @returns Files to download; empty without game collections.
 */
export function prepareGameCollectionFileDownloads({ bundle }: PluginMessagePayload): DownloadFileData[] {
  let files: DownloadFileData[] = [];
  if (isBundleData(bundle)) {
    const { gameObjects } = bundle;
    if (isSerializedGameCollectionData(gameObjects)) {
      const [ gameObject ] = gameObjects;
      const { name: gameObjectName } = gameObject;
      const sanitizedGameObjectName = sanitizeGUIFileName(gameObjectName);
      const fileName = generateGameCollectionFileName(sanitizedGameObjectName);
      const blob = createBlob(gameObject.data);
      files = [ { fileName, blob } ];
    }
  }
  return files;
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
  const invalidateTextLayers = layers.some((layer) => layer.text);
  const writtenBuffer = writePsd(psdFile, { invalidateTextLayers });
  const writtenBytes = new Uint8Array(writtenBuffer);
  const paddedBytes = padPSDLayerBlocks(writtenBytes);
  const buffer = paddedBytes.buffer as ArrayBuffer;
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
    const { name, top, left, text, effects, fillOpacity } = layer;
    const imageData = await convertUint8ArrayToImageData(data);
    if (imageData) {
      const psdLayer: Layer = {
        name,
        top,
        left,
        imageData,
        ...(text ? { text } : {}),
        ...(effects ? { effects } : {}),
        ...(fillOpacity === undefined ? {} : { fillOpacity }),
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
