/**
 * Handles operations with selection in Figma.
 * @packageDocumentation
 */

import config from "config/config.json";
import { PROJECT_CONFIG } from "handoff/project";
import { copyArray, removeDoubles } from "utilities/array";
import { countAtlasSprites } from "utilities/atlas";
import { convertSpriteToPluginSpriteData, isAtlasSpriteComponent } from "utilities/atlasSprite";
import { findSectionWithContextData, generateContextData } from "utilities/context";
import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isFigmaFrame, isFigmaGroup, isFigmaSection, isFigmaSlice, isFigmaText, isLayerAtlas, isLayerAtlasSprite, isLayerGameObject, isLayerGUINode, isLayerNode, isLayerSprite, resolveFigmaNodeId } from "utilities/figma";
import { inferGUITextNodeScale, resolvesGUINodeType } from "utilities/gui";
import { inferGameObjectType, inferTextScale, resolveGameObjectPosition, resolveLabelComponentPosition } from "utilities/inference";
import { ensureOriginalLayer, isSlice9ServiceLayer } from "utilities/slice9";
import { omitNullProperties } from "utilities/objectProperties";
import { canPullSpriteNames } from "utilities/spriteRename";
import { readTemplateLastExport } from "utilities/templateExport";
import { readTrimmedSlice9 } from "utilities/slice9TrimLayer";
import { inspectSelectedLayers } from "utilities/maintenanceScan";
import { isCurrentUIModeDesigner, isCurrentUIModeDeveloper, isCurrentUIModeGameDesigner, isCurrentUIModeMaintenance } from "utilities/ui";

/**
 * Checks if a Figma layer is selectable.
 * @param layer - The Figma layer to check.
 * @returns True if the layer is selectable, false otherwise.
 */
function isSelectable(layer: SceneNode): boolean {
  return !isSlice9ServiceLayer(layer);
}

/**
 * Checks if a single GUI node is selected.
 * @param selection - The selection data.
 * @returns True if a single GUI node is selected, false otherwise.
 */
export function isGUINodeSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gui?.length === 1;
}

/**
 * Checks if multiple GUI nodes are selected.
 * @param selection - The selection data.
 * @returns True if multiple GUI nodes are selected, false otherwise.
 */
export function areMultipleGUINodesSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gui?.length > 1;
}

/**
 * Checks if a single game object is selected.
 * @param selection - The selection data.
 * @returns True if a single game object is selected, false otherwise.
 */
export function isGameObjectSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gameObjects?.length === 1;
}

/**
 * Checks if multiple game objects are selected.
 * @param selection - The selection data.
 * @returns True if multiple game objects are selected, false otherwise.
 */
export function areMultipleGameObjectsSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gameObjects?.length > 1;
}

/**
 * Checks if a single atlas is selected.
 * @param selection - The selection data.
 * @returns True if a single atlas is selected, false otherwise.
 */
export function isAtlasSelected(selection: SelectionData | SelectionUIData) {
  return selection?.atlases?.length === 1;
}

/**
 * Checks if multiple atlases are selected.
 * @param selection - The selection data.
 * @returns True if multiple atlases are selected, false otherwise.
 */
export function areMultipleAtlasesSelected(selection: SelectionData | SelectionUIData) {
  return selection?.atlases?.length > 1;
}

/**
 * Checks if a single atlas sprite is selected.
 * @param selection - The selection data.
 * @returns True if a single atlas sprite is selected, false otherwise.
 */
export function isSpriteSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sprites?.length === 1;
}

/**
 * Checks if multiple atlas sprites are selected.
 * @param selection - The selection data.
 * @returns True if multiple atlas sprites are selected, false otherwise.
 */
export function areMultipleSpritesSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sprites?.length > 1;
}

/**
 * Checks if a single section is selected.
 * @param selection - The selection data.
 * @returns True if a single section is selected, false otherwise.
 */
export function isSectionSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sections?.length === 1;
}

/**
 * Checks if multiple sections are selected.
 * @param selection - The selection data.
 * @returns True if multiple sections are selected, false otherwise.
 */
export function areMultipleSectionsSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sections?.length > 1;
}

/**
 * Checks if a single Figma layer is selected.
 * @param selection - The selection data.
 * @returns True if a single layer is selected, false otherwise.
 */
export function isLayerSelected(selection: SelectionData | SelectionUIData) {
  return selection?.layers?.length === 1;
}

/**
 * Checks if multiple Figma layers are selected.
 * @param selection - The selection data.
 * @returns True if multiple layers are selected, false otherwise.
 */
export function areMultipleLayersSelected(selection: SelectionData | SelectionUIData) {
  return selection?.layers?.length > 1;
}

/**
 * Reduces the current page selection to the selection data.
 * @returns The selection data.
 */
export function reduceSelectionDataFromSelection(): SelectionData {
  const selection: SelectionData = { gui: [], gameObjects: [], atlases: [], sprites: [], sections: [], layers: [] };
  const pluginSelection = figma.currentPage.selection.reduce(selectionDataReducer, selection);
  return pluginSelection;
}

/**
 * Reducer function that sorts selected Figma layers into categories - GUI nodes, game objects, atlases, sections and layers.
 * @param selection - The cumulative selection data.
 * @param layer - The layer to sort into one of the categories.
 * @returns The updated cumulative selection data.
 */
function selectionDataReducer(selection: SelectionData, layer: SceneNode): SelectionData {
  if (isSelectable(layer)) {
    if (isLayerAtlas(layer)) {
      selection.atlases.push(layer);
    } else if (isAtlasSpriteComponent(layer)) {
      selection.sprites.push(layer);
    } else if (isFigmaSection(layer)) {
      selection.sections.push(layer);
    } else if (isLayerNode(layer) && !(isLayerAtlasSprite(layer))) {
      const originalLayer = ensureOriginalLayer(layer);
      if (originalLayer && isLayerNode(originalLayer)) {
        if (isCurrentUIModeDeveloper() || isCurrentUIModeDesigner()) {
          selection.gui.push(originalLayer);
        } else if (isCurrentUIModeGameDesigner()) {
          selection.gameObjects.push(originalLayer);
        } else {
          if (isLayerGUINode(originalLayer)) {
            selection.gui.push(originalLayer);
          }
          if (isLayerGameObject(originalLayer)) {
            selection.gameObjects.push(originalLayer);
          }
        }
      }
      if (!isFigmaText(layer)) {
        selection.layers.push(layer);
      }
    } else if (!isFigmaSlice(layer) && !isFigmaGroup(layer) && !isLayerAtlasSprite(layer)) {
      selection.layers.push(layer);
    }
  }
  return selection;
}

/**
 * Converts plugin selection data to the UI selection data.
 * @param selection - The selection data to convert.
 * @returns The UI selection data.
 */
export async function convertSelectionDataToSelectionUIData(selection: SelectionData): Promise<SelectionUIData> {
  const gui = convertGUI(selection);
  const gameObjects = await convertGameObjects(selection);
  const atlases = convertAtlases(selection);
  const sprites = selection.sprites.map(convertSpriteToPluginSpriteData);
  const sections = convertSections(selection);
  const { layers } = selection;
  const project = PROJECT_CONFIG;
  const context = generateSelectionContextData(selection);
  const meta = await generateSelectionMetaData(selection);
  return {
    gui,
    gameObjects,
    atlases,
    sprites,
    sections,
    layers,
    project,
    context,
    meta
  };
}

/**
 * Converts GUI node selection data to the plugin GUI node data.
 * @param selection - The selection data.
 * @returns The converted array of the plugin GUI node data.
 */
function convertGUI(selection: SelectionData) {
  return selection.gui.reduce(guiNodeConverter, []);
}

/**
 * Reducer function that converts GUI node selection data to the plugin GUI node data.
 * @param data - The cumulative plugin GUI node data.
 * @param layer - The layer to convert to the plugin GUI node data.
 * @returns The updated cumulative plugin GUI node data.
 */
function guiNodeConverter(data: PluginGUINodeData[], layer: Exclude<ExportableLayer, SliceLayer>): PluginGUINodeData[] {
  const pluginData = getPluginData(layer, "defoldGUINode");
  const storedData = pluginData ? omitNullProperties(pluginData) : null;
  const { name: id } = layer;
  const type = resolvesGUINodeType(layer, pluginData);
  const template_name = pluginData?.template_name || id;
  const guiNodeData: PluginGUINodeData = {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    ...storedData,
    template_name,
    id,
    type,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
  data.push(guiNodeData);
  return data;
}

/**
 * Converts game object selection data to the plugin game object data.
 * @param gameObjects - The selection data.
 * @returns The converted array of the plugin game object data.
 */
async function convertGameObjects(selection: SelectionData): Promise<PluginGameObjectData[]> {
  const { gameObjects } = selection;
  const gameObjectData: Promise<PluginGameObjectData>[] = [];
  for (const layer of gameObjects) {
    gameObjectData.push(gameObjectConverter(layer));
  }
  return Promise.all(gameObjectData);
}

/**
 * Converts game object selection data to the plugin game object data.
 * @param layer - The layer to convert to the plugin game object data.
 * @returns The converted plugin game object data.
 */
async function gameObjectConverter(layer: Exclude<ExportableLayer, SliceLayer>): Promise<PluginGameObjectData> {
  const pluginData = getPluginData(layer, "defoldGameObject");
  const { name: id } = layer;
  const type = await inferGameObjectType(layer);
  const position = isFigmaText(layer) ? resolveLabelComponentPosition(layer, pluginData) : resolveGameObjectPosition(layer, pluginData);
  const gameObjectData: PluginGameObjectData = {
    ...config.gameObjectDefaultValues,
    ...config.gameObjectDefaultSpecialValues,
    ...pluginData,
    id,
    type,
    position,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
  return gameObjectData;
}

/**
 * Converts atlas selection data to the plugin atlas data.
 * @param selection - The selection data.
 * @returns The converted array of the plugin atlas data.
 */
function convertAtlases(selection: SelectionData) {
  return selection.atlases.reduce(atlasConverter, []);
}

/**
 * Reducer function that converts atlas selection data to the plugin atlas data.
 * @param data - The cumulative plugin atlas data.
 * @param layer - The layer to convert to the plugin atlas data.
 */
function atlasConverter(data: PluginAtlasData[], layer: DataLayer): PluginAtlasData[] {
  if (isLayerAtlas(layer)) {
    const pluginData = getPluginData(layer, "defoldAtlas");
    if (pluginData) {
      data.push(pluginData);
    }
  }
  return data;
}

/**
 * Converts section selection data to the plugin section data.
 * @param selection - The selection data.
 * @returns The converted array of the plugin section data.
 */
function convertSections(selection: SelectionData) {
  return selection.sections.reduce(sectionConverter, []);
}

/**
 * Reducer function that converts section selection data to the plugin section data.
 * @param data - The cumulative plugin section data.
 * @param layer - The layer to convert to the plugin section data.
 */
function sectionConverter(data: PluginSectionData[], layer: SectionNode): PluginSectionData[] {
  const pluginData = getPluginData(layer, "defoldSection");
  const { name: id } = layer;
  const sectionData: PluginSectionData = {
    ...config.sectionDefaultValues,
    ...pluginData,
    id
  };
  data.push(sectionData);
  return data;
}

/**
 * Generates the context data based on the selection data.
 * @param selection - The selection data.
 * @returns The plugin context data.
 */
export function generateSelectionContextData(selection: SelectionData): PluginContextData {
  if (selection.gui.length === 1) {
    const { gui: [ guiNode ] } = selection;
    return generateContextData(guiNode);
  }
  const layers = copyArray(config.sectionDefaultValues.layers);
  const materials = copyArray(config.sectionDefaultValues.materials);
  const ignorePrefixes = config.sectionDefaultValues.ignorePrefixes;
  return {
    layers,
    materials,
    ignorePrefixes,
  };
}

/**
 * Generates the selection UI metadata based on the selection data.
 * @param selection - The selection data.
 * @returns The selection UI metadata.
 */
async function generateSelectionMetaData(selection: SelectionData): Promise<SelectionUIMetaData> {
  const canTryMatch = checkForMatchingGUINodes(selection);
  const originalValues = await tryFindOriginalGUINodeData(selection);
  const atlasSpriteCount = resolveSelectedAtlasSpriteCount(selection);
  const textScale = resolveSelectedTextScale(selection);
  const nodes = pickNodesFromSelectionData(selection);
  const canPullSpriteNamesForSelection = await canPullSpriteNames(nodes);
  const templateLastExportedAt = await resolveSelectedTemplateLastExport(selection);
  const componentSettingsLocked = await hasComponentSettingsLockedGUINodes(selection);
  const trimmedSlice9 = await resolveSelectedTrimmedSlice9(nodes);
  const inspection = isCurrentUIModeMaintenance() ? await inspectSelectedLayers(figma.currentPage.selection) : null;
  return { canTryMatch, originalValues, atlasSpriteCount, textScale, canPullSpriteNames: canPullSpriteNamesForSelection, templateLastExportedAt, componentSettingsLocked, trimmedSlice9, inspection };
}

/**
 * Resolves when the template of the selected GUI node was last written by an export.
 * @param selection - The selection data.
 * @returns The export time as an ISO string if a single GUI node is selected and its template was exported, otherwise null.
 */
async function resolveSelectedTemplateLastExport(selection: SelectionData): Promise<WithNull<string>> {
  const [ guiNode ] = selection.gui;
  const lastExport = selection.gui.length === 1 ? await readTemplateLastExport(guiNode) : null;
  return lastExport;
}

/**
 * Resolves the borders the selected sprite instance's sprite was trimmed with, to offer them as its Slice 9.
 * @param nodes - The selected GUI nodes and game objects.
 * @returns The trimmed borders when a single instance of a trimmed sprite is selected, otherwise null.
 */
async function resolveSelectedTrimmedSlice9(nodes: SceneNode[]): Promise<WithNull<Vector4>> {
  const [ node ] = nodes;
  const borders = nodes.length === 1 ? await readTrimmedSlice9(node) : null;
  return borders;
}

/**
 * Resolves the number of sprites of the selected atlas.
 * @param selection - The selection data.
 * @returns The number of sprites if a single atlas is selected, otherwise undefined.
 */
function resolveSelectedAtlasSpriteCount(selection: SelectionData): number | undefined {
  if (isAtlasSelected(selection)) {
    const [ atlas ] = selection.atlases;
    return countAtlasSprites(atlas);
  }
  return undefined;
}

/**
 * Resolves the Defold scale of the selected text layer: the GUI text node scale or the label scale, depending on the selection.
 * @param selection - The selection data.
 * @returns The resolved text scale if a single text layer is selected, otherwise undefined.
 */
function resolveSelectedTextScale(selection: SelectionData): Vector4 | undefined {
  const { gui, gameObjects } = selection;
  if (gui.length === 1 && isFigmaText(gui[0])) {
    return inferGUITextNodeScale(gui[0]);
  }
  if (gameObjects.length === 1 && isFigmaText(gameObjects[0])) {
    return inferTextScale(gameObjects[0]);
  }
  return undefined;
}

/**
 * Determines whether the selected GUI node can be matched with the parent GUI node.
 * @param selection - The selection data.
 * @returns True if the selected GUI node can be matched with the parent GUI node, false otherwise.
 */
export function checkForMatchingGUINodes(selection: SelectionData): boolean {
  if (selection.gui.length === 1) {
    const [ guiNode ] = selection.gui;
    const { parent } = guiNode;
    return parent !== null && (isFigmaFrame(guiNode) || isFigmaComponentInstance(guiNode)) && isFigmaFrame(parent);
  }
  return false;
}

/**
 * Attempts to find the original GUI node data of the selected GUI node.
 * @param selection - The selection data.
 * @returns The original GUI node data.
 */
async function tryFindOriginalGUINodeData(selection: SelectionData): Promise<WithNull<PluginGUINodeData>> {
  let originalData: WithNull<PluginGUINodeData> = null;
  if (selection.gui.length === 1) {
    const [ node ] = selection.gui;
    const pluginData = await findFollowedMainComponentGUINodeData(node);
    if (pluginData) {
      originalData = {
        ...config.guiNodeDefaultValues,
        ...config.guiNodeDefaultSpecialValues,
        ...pluginData,
      };
    }
  }
  return originalData;
}

/**
 * Finds the GUI node data of the main component the layer follows.
 * Only instances that are not sprites follow their main component, and only when it has GUI node data;
 * such instances always take the component-level settings (Export Once, template, script) from it.
 * @param layer - The layer to check.
 * @returns The main component's raw GUI node data, or null if the layer does not follow a main component.
 */
async function findFollowedMainComponentGUINodeData(layer: SceneNode): Promise<WithNull<PluginGUINodeData>> {
  let pluginData: WithNull<PluginGUINodeData> = null;
  if (isFigmaComponentInstance(layer)) {
    const isSprite = await isLayerSprite(layer);
    const mainComponent = isSprite ? null : await findMainFigmaComponent(layer);
    pluginData = mainComponent ? getPluginData(mainComponent, "defoldGUINode") ?? null : null;
  }
  return pluginData;
}

/**
 * Determines whether any selected GUI node takes its component-level settings from a main component, so they cannot be changed on it.
 * @param selection - The selection data.
 * @returns True if at least one selected GUI node follows its main component, otherwise false.
 */
async function hasComponentSettingsLockedGUINodes(selection: SelectionData): Promise<boolean> {
  let locked = false;
  for (const node of selection.gui) {
    if (!locked) {
      const pluginData = await findFollowedMainComponentGUINodeData(node);
      locked = !!pluginData;
    }
  }
  return locked;
}

/**
 * Reduces the selected section to an array of unique atlases it contains.
 * @param selection - The selection data.
 * @returns The array of unique atlases.
 */
export function reduceAtlasesFromSelectionData(selection: SelectionData): ComponentSetNode[] {
  const impliedSections = selection.atlases.reduce(impliedSectionAtlasesReducer, { sections: [], atlases: [ ...selection.atlases ] });
  const totalSections = removeDoubles([ ...selection.sections, ...impliedSections.sections ]);
  const restAtlases = removeDoubles([ ...impliedSections.atlases ]);
  const atlases = totalSections.reduce(sectionAtlasesReducer, [...restAtlases ]);
  return atlases;
}

function impliedSectionAtlasesReducer(impliedSections: { sections: SectionNode[], atlases: ComponentSetNode[] }, atlas: ComponentSetNode): { sections: SectionNode[], atlases: ComponentSetNode[] } {
  const atlasContextSection = findSectionWithContextData(atlas);
  if (atlasContextSection) {
    const atlasContextData = getPluginData(atlasContextSection, "defoldSection");
    if (atlasContextData?.jumbo) {
      impliedSections.sections.push(atlasContextSection);
    } else {
      impliedSections.atlases.push(atlas);
    }
  }
  return impliedSections;
}

/**
 * Reducer function that sorts atlases from the selected section.
 * @param atlases - The cumulative array of unique atlases.
 * @param section - The section to sort atlases from.
 * @returns The updated cumulative array of atlases.
 */
function sectionAtlasesReducer(atlases: ComponentSetNode[], section: SectionNode): ComponentSetNode[] {
    const sectionAtlases = section.children.filter((child) => uniqueAtlasFilter(child, atlases));
    return [ ...atlases, ...sectionAtlases ];
}

/**
 * Filter function that checks if the Figma layer is a unique atlas.
 * @param layer - The Figma layer to check.
 * @param atlases - The list of unique atlases.
 * @returns True if the layer is a unique atlas, false otherwise.
 */
function uniqueAtlasFilter(layer: SceneNode, atlases: ComponentSetNode[]): layer is ComponentSetNode {
  return isLayerAtlas(layer) && !atlases.includes(layer);
}

/**
 * Picks all the GUI nodes from the selection data.
 * @param selection - The selection data. 
 * @returns The array of GUI nodes.
 */
export function pickGUIFromSelectionData(selection: SelectionData) {
  const { gui } = selection;
  return gui;
}

/**
 * Picks the first GUI node from the selection data.
 * @param selection - The selection data.
 * @returns The first GUI node.
 */
export function pickFirstGUINodeFromSelectionData(selection: SelectionData) {
  const { gui: [ layer ] } = selection;
  return layer;
}

/**
 * Picks all the game objects from the selection data.
 * @param selection - The selection data.
 * @returns The array of game objects.
 */
export function pickGameObjectsFromSelectionData(selection: SelectionData) {
  const { gameObjects } = selection;
  return gameObjects;
}

/**
 * Picks the first game object from the selection data.
 * @param selection - The selection data.
 * @returns The first game object.
 */
export function pickFirstGameObjectFromSelectionData(selection: SelectionData) {
  const { gameObjects: [ layer ] } = selection;
  return layer;
}

/**
 * Picks all the GUI nodes and game objects from the selection data, without duplicates.
 * @param selection - The selection data.
 * @returns The array of GUI nodes and game objects.
 */
export function pickNodesFromSelectionData(selection: SelectionData) {
  const { gui, gameObjects } = selection;
  const nodes = removeDoubles([ ...gui, ...gameObjects ]);
  return nodes;
}

/**
 * Picks all the atlases from the selection data.
 * @param selection - The selection data.
 * @returns The array of atlases.
 */
export function pickAtlasesFromSelectionData(selection: SelectionData) {
  const { atlases } = selection;
  return atlases;
}

/**
 * Picks all the atlases from the selection data.
 * @param selection - The selection data.
 * @returns The array of atlases.
 */
export function pickFirstAtlasFromSelectionData(selection: SelectionData) {
  const { atlases: [ layer ] } = selection;
  return layer;
}

/**
 * Picks all the atlas sprites from the selection data.
 * @param selection - The selection data.
 * @returns The array of atlas sprites.
 */
export function pickSpritesFromSelectionData(selection: SelectionData) {
  const { sprites } = selection;
  return sprites;
}

/**
 * Picks the first atlas sprite from the selection data.
 * @param selection - The selection data.
 * @returns The first atlas sprite.
 */
export function pickFirstSpriteFromSelectionData(selection: SelectionData) {
  const { sprites: [ sprite ] } = selection;
  return sprite;
}

/**
 * Picks the selected layers from the selection data.
 * @param selection - The selection data.
 * @returns The selected layers.
 */
export function pickLayersFromSelectionData(selection: SelectionData) {
  const { layers } = selection;
  return layers;
}

export function isSameGUINodeSelected(selection: SelectionUIData, currentSelection: SelectionUIData): boolean {
  const [selectedNode] = selection.gui;
  const [currentNode] = currentSelection.gui;
  return selectedNode.figma_node_id == currentNode.figma_node_id;
}

export function isSameGameObjectSelected(selection: SelectionUIData, currentSelection: SelectionUIData): boolean {
  const [selectedNode] = selection.gameObjects;
  const [currentNode] = currentSelection.gameObjects;
  return selectedNode.figma_node_id == currentNode.figma_node_id;
}
