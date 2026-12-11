/**
 * Renames sprite instances after the sprites of their source atlases.
 * @packageDocumentation
 */

import { findClosestFigmaComponentInstance, findMainFigmaComponent, isFigmaComponentInstance, isFigmaRemoved, isFigmaSceneNode, isLayerAtlas } from "utilities/figma";
import { ensureOriginalLayer, tryUpdateSlice9PlaceholderLayerName } from "utilities/slice9";
import { hasDefaultSpriteInstanceName, parseSpriteName, shouldRenameToSpriteName } from "utilities/spriteName";

type SpriteSourceData = {
  atlas: ComponentSetNode,
  component: ComponentNode,
  spriteName: string,
};

/**
 * Finds the atlas and the sprite component an instance was made from.
 * @param layer - The instance to find the source for.
 * @returns The source atlas, sprite component and sprite name, or null if the instance is not a sprite.
 */
async function findSpriteSource(layer: InstanceNode): Promise<WithNull<SpriteSourceData>> {
  const component = await findMainFigmaComponent(layer);
  const atlas = component?.parent;
  if (component && atlas && isLayerAtlas(atlas)) {
    const spriteName = parseSpriteName(component.name);
    return { atlas, component, spriteName };
  }
  return null;
}

/**
 * Renames the sprite instance and its slice9 placeholder, if it has one.
 * @param layer - The sprite instance to rename.
 * @param name - The new name.
 */
function renameSpriteLayer(layer: InstanceNode, name: string) {
  layer.name = name;
  tryUpdateSlice9PlaceholderLayerName(layer);
}

/**
 * Determines whether the layer is a sprite instance whose name differs from its sprite name.
 * @param layer - The layer to check; a slice9 placeholder is resolved to its sprite instance.
 * @returns True if the sprite name can be pulled for the layer, otherwise false.
 */
async function canPullSpriteName(layer: SceneNode): Promise<boolean> {
  const originalLayer = ensureOriginalLayer(layer);
  let canPull = false;
  if (isFigmaComponentInstance(originalLayer)) {
    const source = await findSpriteSource(originalLayer);
    canPull = !!source && shouldRenameToSpriteName(originalLayer.name, source.spriteName);
  }
  return canPull;
}

/**
 * Determines whether any of the layers is a sprite instance whose name differs from its sprite name.
 * @param layers - The layers to check.
 * @returns True if the sprite name can be pulled for at least one layer, otherwise false.
 */
export async function canPullSpriteNames(layers: SceneNode[]): Promise<boolean> {
  let canPull = false;
  let index = 0;
  while (!canPull && index < layers.length) {
    canPull = await canPullSpriteName(layers[index]);
    index += 1;
  }
  return canPull;
}

/**
 * Attempts to rename the layer after the sprite of its source atlas.
 * @param layer - The sprite instance or its slice9 placeholder.
 * @returns True if the layer was renamed, otherwise false.
 */
async function tryPullSpriteName(layer: SceneNode): Promise<boolean> {
  const originalLayer = ensureOriginalLayer(layer);
  let renamed = false;
  if (isFigmaComponentInstance(originalLayer)) {
    const source = await findSpriteSource(originalLayer);
    if (source && shouldRenameToSpriteName(originalLayer.name, source.spriteName)) {
      renameSpriteLayer(originalLayer, source.spriteName);
      renamed = true;
    }
  }
  return renamed;
}

/**
 * Renames the layers after the sprites of their source atlases. Layers that are not sprites are skipped.
 * @param layers - The sprite instances or their slice9 placeholders.
 * @returns The number of renamed layers.
 */
export async function pullSpriteNames(layers: SceneNode[]): Promise<number> {
  let renamedCount = 0;
  for (const layer of layers) {
    if (await tryPullSpriteName(layer)) {
      renamedCount += 1;
    }
  }
  return renamedCount;
}

/**
 * Determines whether the layer is selected or lies inside a selected layer.
 * Pasted, dropped and duplicated layers are selected by Figma, while layers the plugin creates (export clones) are not.
 * @param layer - The layer to check.
 * @param selection - The current page selection.
 * @returns True if the layer is within the selection, otherwise false.
 */
function isWithinSelection(layer: BaseNode, selection: readonly SceneNode[]): boolean {
  const selectedIds = new Set(selection.map(selectedLayer => selectedLayer.id));
  let currentLayer: WithNull<BaseNode> = layer;
  let isSelected = false;
  while (currentLayer && !isSelected) {
    isSelected = selectedIds.has(currentLayer.id);
    currentLayer = currentLayer.parent;
  }
  return isSelected;
}

/**
 * Determines whether the instance is a sublayer of another instance (renaming it would create an override).
 * @param layer - The instance to check.
 * @returns True if the instance is nested inside another instance, otherwise false.
 */
function isNestedInComponentInstance(layer: InstanceNode): boolean {
  const { parent } = layer;
  let isNested = false;
  if (parent && isFigmaSceneNode(parent)) {
    const parentInstance = findClosestFigmaComponentInstance(parent);
    isNested = !!parentInstance;
  }
  return isNested;
}

/**
 * Collects the instances created with the layer: the layer itself, or the instances inside a created frame or group.
 * @param layer - The created layer.
 * @returns The created instances that are not sublayers of other instances.
 */
function collectCreatedInstances(layer: SceneNode): InstanceNode[] {
  let instances: InstanceNode[] = [];
  if (isFigmaComponentInstance(layer)) {
    instances = [ layer ];
  } else if ("findAllWithCriteria" in layer) {
    const descendants = layer.findAllWithCriteria({ types: [ "INSTANCE" ] });
    instances = descendants.filter(instance => !isNestedInComponentInstance(instance));
  }
  return instances;
}

/**
 * Renames the sprite instance after its sprite if it still has the default name Figma gave it (the atlas name).
 * @param layer - The created instance.
 */
async function tryRenameCreatedSpriteInstance(layer: InstanceNode) {
  const source = await findSpriteSource(layer);
  if (source && !isFigmaRemoved(layer)) {
    const { atlas, component, spriteName } = source;
    const isDefaultName = hasDefaultSpriteInstanceName(layer.name, atlas.name, component.name);
    if (isDefaultName && shouldRenameToSpriteName(layer.name, spriteName)) {
      renameSpriteLayer(layer, spriteName);
    }
  }
}

/**
 * Renames pasted, dropped or duplicated sprite instances after their sprites.
 * Only layers within the current selection are considered, so layers the plugin creates on its own are left untouched.
 * @param layers - The created layers.
 */
export async function tryRenameCreatedSpriteInstances(layers: SceneNode[]) {
  const { selection } = figma.currentPage;
  const selectedLayers = layers.filter(layer => !isFigmaRemoved(layer) && isWithinSelection(layer, selection));
  const instances = selectedLayers.flatMap(collectCreatedInstances);
  const uniqueInstances = [ ...new Set(instances) ];
  for (const instance of uniqueInstances) {
    await tryRenameCreatedSpriteInstance(instance);
  }
}
