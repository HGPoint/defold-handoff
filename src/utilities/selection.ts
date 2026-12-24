/**
 * Builds selection data for the plugin and the UI.
 * @packageDocumentation
 */

import config from "config/config.json";
import { copyArray, removeDoubles } from "utilities/array";
import { countAtlasSprites } from "utilities/atlas";
import { convertSpriteToPluginSpriteData, isAtlasSpriteComponent } from "utilities/atlasSprite";
import { findSectionWithContextData, generateContextData } from "utilities/context";
import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isFigmaFrame, isFigmaGroup, isFigmaSection, isFigmaSlice, isFigmaText, isLayerAtlas, isLayerAtlasSprite, isLayerGameObject, isLayerGUINode, isLayerNode, isLayerSprite, resolveFigmaNodeId } from "utilities/figma";
import { inferGUITextNodeScale, resolvesGUINodeType } from "utilities/gui";
import { inferGameObjectType, inferTextScale, resolveGameObjectPosition, resolveLabelComponentPosition } from "utilities/inference";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { applySlice9SizeMode, ensureOriginalLayer, isSlice9ServiceLayer } from "utilities/slice9";
import { omitNullProperties } from "utilities/objectProperties";
import { canPullSpriteNames } from "utilities/spriteRename";
import { readTemplateLastExport } from "utilities/templateExport";
import { readTrimmedSlice9 } from "utilities/slice9TrimLayer";
import { inspectSelectedLayers } from "utilities/maintenanceScan";
import { isCurrentUIModeDesigner, isCurrentUIModeDeveloper, isCurrentUIModeGameDesigner, isCurrentUIModeMaintenance } from "utilities/uiMode";

/**
 * Checks whether a layer is selectable.
 * @param layer - Layer to check.
 * @returns Whether the layer is selectable.
 */
function isSelectable(layer: SceneNode): boolean {
  return !isSlice9ServiceLayer(layer);
}

/**
 * Checks whether a single GUI node is selected.
 * @param selection - Selection data.
 * @returns Whether a single GUI node is selected.
 */
export function isGUINodeSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gui?.length === 1;
}

/**
 * Checks whether multiple GUI nodes are selected.
 * @param selection - Selection data.
 * @returns Whether multiple GUI nodes are selected.
 */
export function areMultipleGUINodesSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gui?.length > 1;
}

/**
 * Checks whether a single game object is selected.
 * @param selection - Selection data.
 * @returns Whether a single game object is selected.
 */
export function isGameObjectSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gameObjects?.length === 1;
}

/**
 * Checks whether multiple game objects are selected.
 * @param selection - Selection data.
 * @returns Whether multiple game objects are selected.
 */
export function areMultipleGameObjectsSelected(selection: SelectionData | SelectionUIData) {
  return selection?.gameObjects?.length > 1;
}

/**
 * Checks whether a single atlas is selected.
 * @param selection - Selection data.
 * @returns Whether a single atlas is selected.
 */
export function isAtlasSelected(selection: SelectionData | SelectionUIData) {
  return selection?.atlases?.length === 1;
}

/**
 * Checks whether multiple atlases are selected.
 * @param selection - Selection data.
 * @returns Whether multiple atlases are selected.
 */
export function areMultipleAtlasesSelected(selection: SelectionData | SelectionUIData) {
  return selection?.atlases?.length > 1;
}

/**
 * Checks whether a single atlas sprite is selected.
 * @param selection - Selection data.
 * @returns Whether a single atlas sprite is selected.
 */
export function isSpriteSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sprites?.length === 1;
}

/**
 * Checks whether multiple atlas sprites are selected.
 * @param selection - Selection data.
 * @returns Whether multiple atlas sprites are selected.
 */
export function areMultipleSpritesSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sprites?.length > 1;
}

/**
 * Checks whether a single section is selected.
 * @param selection - Selection data.
 * @returns Whether a single section is selected.
 */
export function isSectionSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sections?.length === 1;
}

/**
 * Checks whether multiple sections are selected.
 * @param selection - Selection data.
 * @returns Whether multiple sections are selected.
 */
export function areMultipleSectionsSelected(selection: SelectionData | SelectionUIData) {
  return selection?.sections?.length > 1;
}

/**
 * Checks whether a single Figma layer is selected.
 * @param selection - Selection data.
 * @returns Whether a single layer is selected.
 */
export function isLayerSelected(selection: SelectionData | SelectionUIData) {
  return selection?.layers?.length === 1;
}

/**
 * Checks whether multiple Figma layers are selected.
 * @param selection - Selection data.
 * @returns Whether multiple layers are selected.
 */
export function areMultipleLayersSelected(selection: SelectionData | SelectionUIData) {
  return selection?.layers?.length > 1;
}

/**
 * Reduces the current page selection to the selection data.
 * @returns Selection data.
 */
export function reduceSelectionDataFromSelection(): SelectionData {
  const selection: SelectionData = { gui: [], gameObjects: [], atlases: [], sprites: [], sections: [], layers: [] };
  const pluginSelection = figma.currentPage.selection.reduce(selectionDataReducer, selection);
  return pluginSelection;
}

/**
 * Sorts a selected layer into GUI nodes, game objects, atlases, sections or layers.
 * @param selection - Cumulative selection data.
 * @param layer - Layer to sort into one of the categories.
 * @returns Selection data.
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
 * @param selection - Selection data to convert.
 * @returns UI selection data.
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
 * @param selection - Selection data.
 * @returns Array of the plugin GUI node data.
 */
function convertGUI(selection: SelectionData) {
  return selection.gui.reduce(guiNodeConverter, []);
}

/**
 * Reducer that converts GUI node selection data to the plugin GUI node data.
 * @param data - Cumulative plugin GUI node data.
 * @param layer - Layer to convert to the plugin GUI node data.
 * @returns Plugin GUI node data.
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
  const sizedData = applySlice9SizeMode(guiNodeData);
  data.push(sizedData);
  return data;
}

/**
 * Converts selected game objects to UI data.
 * @param selection - Selection data.
 * @returns Game object data.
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
 * @param layer - Layer to convert to the plugin game object data.
 * @returns Plugin game object data.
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
  return applySlice9SizeMode(gameObjectData);
}

/**
 * Converts atlas selection data to the plugin atlas data.
 * @param selection - Selection data.
 * @returns Array of the plugin atlas data.
 */
function convertAtlases(selection: SelectionData) {
  return selection.atlases.reduce(atlasConverter, []);
}

/**
 * Adds an atlas's UI data.
 * @param data - Cumulative plugin atlas data.
 * @param layer - Layer to convert to the plugin atlas data.
 * @returns Atlas data.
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
 * @param selection - Selection data.
 * @returns Array of the plugin section data.
 */
function convertSections(selection: SelectionData) {
  return selection.sections.reduce(sectionConverter, []);
}

/**
 * Adds a section's UI data.
 * @param data - Cumulative plugin section data.
 * @param layer - Layer to convert to the plugin section data.
 * @returns Section data.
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
 * @param selection - Selection data.
 * @returns Plugin context data.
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
 * @param selection - Selection data.
 * @returns Selection UI metadata.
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
 * Gets when the selected GUI node's template was last written.
 * @param selection - Selection data.
 * @returns ISO time, or null.
 */
async function resolveSelectedTemplateLastExport(selection: SelectionData): Promise<WithNull<string>> {
  const [ guiNode ] = selection.gui;
  const lastExport = selection.gui.length === 1 ? await readTemplateLastExport(guiNode) : null;
  return lastExport;
}

/**
 * Gets the trim borders of the selected sprite instance's sprite, to offer as slice 9.
 * @param nodes - Selected GUI nodes and game objects.
 * @returns Borders, or null.
 */
async function resolveSelectedTrimmedSlice9(nodes: SceneNode[]): Promise<WithNull<Vector4>> {
  const [ node ] = nodes;
  const borders = nodes.length === 1 ? await readTrimmedSlice9(node) : null;
  return borders;
}

/**
 * Resolves the number of sprites of the selected atlas.
 * @param selection - Selection data.
 * @returns Number of sprites if a single atlas is selected, otherwise undefined.
 */
function resolveSelectedAtlasSpriteCount(selection: SelectionData): number | undefined {
  if (isAtlasSelected(selection)) {
    const [ atlas ] = selection.atlases;
    return countAtlasSprites(atlas);
  }
  return undefined;
}

/**
 * Gets the Defold scale of the selected text layer.
 * @param selection - Selection data.
 * @returns Text scale if a single text layer is selected, otherwise undefined.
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
 * Checks whether the selected GUI node can be matched with the parent GUI node.
 * @param selection - Selection data.
 * @returns Whether the selected GUI node can be matched with the parent GUI node.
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
 * @param selection - Selection data.
 * @returns Original GUI node data.
 */
async function tryFindOriginalGUINodeData(selection: SelectionData): Promise<WithNull<PluginGUINodeData>> {
  let originalData: WithNull<PluginGUINodeData> = null;
  if (selection.gui.length === 1) {
    const [ node ] = selection.gui;
    const pluginData = await findFollowedMainComponentGUINodeData(node);
    if (pluginData) {
      const completeData: PluginGUINodeData = {
        ...config.guiNodeDefaultValues,
        ...config.guiNodeDefaultSpecialValues,
        ...pluginData,
      };
      originalData = applySlice9SizeMode(completeData);
    }
  }
  return originalData;
}

/**
 * Gets the main component's GUI data if the layer follows it.
 * @param layer - Layer to check.
 * @returns GUI data, or null.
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
 * Checks whether any selected GUI node takes component settings from its main component.
 * @param selection - Selection data.
 * @returns Whether at least one selected GUI node follows its main component.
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
 * @param selection - Selection data.
 * @returns Array of unique atlases.
 */
export function reduceAtlasesFromSelectionData(selection: SelectionData): ComponentSetNode[] {
  const impliedSections = selection.atlases.reduce(impliedSectionAtlasesReducer, { sections: [], atlases: [ ...selection.atlases ] });
  const totalSections = removeDoubles([ ...selection.sections, ...impliedSections.sections ]);
  const restAtlases = removeDoubles([ ...impliedSections.atlases ]);
  const atlases = totalSections.reduce(sectionAtlasesReducer, [...restAtlases ]);
  return atlases;
}

/**
 * Picks the selected atlases and the atlases of the selected sections, without the other atlases of jumbo sections.
 * @param selection - Selection data.
 * @returns Array of unique atlases.
 */
export function pickAtlasesWithSectionsFromSelectionData(selection: SelectionData): ComponentSetNode[] {
  const { atlases, sections } = selection;
  return sections.reduce(sectionAtlasesReducer, atlases);
}

/**
 * Adds an atlas's jumbo section to the implied sections.
 * @param impliedSections - Implied sections and atlases so far.
 * @param atlas - Atlas.
 * @returns Implied sections and atlases.
 */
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
 * Reducer that sorts atlases from the selected section.
 * @param atlases - Cumulative array of unique atlases.
 * @param section - Section to sort atlases from.
 * @returns Array of atlases.
 */
function sectionAtlasesReducer(atlases: ComponentSetNode[], section: SectionNode): ComponentSetNode[] {
    const sectionAtlases = section.children.filter((child) => uniqueAtlasFilter(child, atlases));
    return [ ...atlases, ...sectionAtlases ];
}

/**
 * Filter function that checks if the layer is a unique atlas.
 * @param layer - Layer to check.
 * @param atlases - List of unique atlases.
 * @returns Whether the layer is a unique atlas.
 */
function uniqueAtlasFilter(layer: SceneNode, atlases: ComponentSetNode[]): layer is ComponentSetNode {
  return isLayerAtlas(layer) && !atlases.includes(layer);
}

/**
 * Picks all the GUI nodes from the selection data.
 * @param selection - Selection data.
 * @returns Array of GUI nodes.
 */
export function pickGUIFromSelectionData(selection: SelectionData) {
  const { gui } = selection;
  return gui;
}

/**
 * Picks the first GUI node from the selection data.
 * @param selection - Selection data.
 * @returns First GUI node.
 */
export function pickFirstGUINodeFromSelectionData(selection: SelectionData) {
  const { gui: [ layer ] } = selection;
  return layer;
}

/**
 * Picks all the game objects from the selection data.
 * @param selection - Selection data.
 * @returns Array of game objects.
 */
export function pickGameObjectsFromSelectionData(selection: SelectionData) {
  const { gameObjects } = selection;
  return gameObjects;
}

/**
 * Picks the first game object from the selection data.
 * @param selection - Selection data.
 * @returns First game object.
 */
export function pickFirstGameObjectFromSelectionData(selection: SelectionData) {
  const { gameObjects: [ layer ] } = selection;
  return layer;
}

/**
 * Picks all the GUI nodes and game objects from the selection data, without duplicates.
 * @param selection - Selection data.
 * @returns Array of GUI nodes and game objects.
 */
export function pickNodesFromSelectionData(selection: SelectionData) {
  const { gui, gameObjects } = selection;
  const nodes = removeDoubles([ ...gui, ...gameObjects ]);
  return nodes;
}

/**
 * Picks all the atlases from the selection data.
 * @param selection - Selection data.
 * @returns Array of atlases.
 */
export function pickAtlasesFromSelectionData(selection: SelectionData) {
  const { atlases } = selection;
  return atlases;
}

/**
 * Picks all the atlases from the selection data.
 * @param selection - Selection data.
 * @returns Array of atlases.
 */
export function pickFirstAtlasFromSelectionData(selection: SelectionData) {
  const { atlases: [ layer ] } = selection;
  return layer;
}

/**
 * Picks all the atlas sprites from the selection data.
 * @param selection - Selection data.
 * @returns Array of atlas sprites.
 */
export function pickSpritesFromSelectionData(selection: SelectionData) {
  const { sprites } = selection;
  return sprites;
}

/**
 * Picks the first atlas sprite from the selection data.
 * @param selection - Selection data.
 * @returns First atlas sprite.
 */
export function pickFirstSpriteFromSelectionData(selection: SelectionData) {
  const { sprites: [ sprite ] } = selection;
  return sprite;
}

/**
 * Picks the selected layers from the selection data.
 * @param selection - Selection data.
 * @returns Selected layers.
 */
export function pickLayersFromSelectionData(selection: SelectionData) {
  const { layers } = selection;
  return layers;
}

/**
 * Checks whether two selections hold the same GUI node.
 * @param selection - New selection.
 * @param currentSelection - Current selection.
 * @returns Whether the node is the same.
 */
export function isSameGUINodeSelected(selection: SelectionUIData, currentSelection: SelectionUIData): boolean {
  const [selectedNode] = selection.gui;
  const [currentNode] = currentSelection.gui;
  return selectedNode.figma_node_id == currentNode.figma_node_id;
}

/**
 * Checks whether two selections hold the same game object.
 * @param selection - New selection.
 * @param currentSelection - Current selection.
 * @returns Whether the game object is the same.
 */
export function isSameGameObjectSelected(selection: SelectionUIData, currentSelection: SelectionUIData): boolean {
  const [selectedNode] = selection.gameObjects;
  const [currentNode] = currentSelection.gameObjects;
  return selectedNode.figma_node_id == currentNode.figma_node_id;
}
