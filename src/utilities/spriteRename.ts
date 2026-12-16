/**
 * Renames sprite instances after their sprites.
 * @packageDocumentation
 */

import { findClosestFigmaComponentInstance, findMainFigmaComponent, isFigmaComponentInstance, isFigmaRemoved, isFigmaSceneNode, isLayerAtlas } from "utilities/figma";
import { ensureOriginalLayer, tryUpdateSlice9PlaceholderLayerName } from "utilities/slice9";
import { hasDefaultSpriteInstanceName, parseSpriteName, shouldRenameToSpriteName } from "utilities/spriteName";

/**
 * Sprite component with its atlas and name.
 */
type SpriteSourceData = {
  atlas: ComponentSetNode,
  component: ComponentNode,
  spriteName: string,
};

/**
 * Finds the atlas, sprite and name behind a sprite instance.
 * @param layer - Instance to find the source for.
 * @returns Sprite source, or null.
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
 * @param layer - Sprite instance to rename.
 * @param name - New name.
 */
function renameSpriteLayer(layer: InstanceNode, name: string) {
  layer.name = name;
  tryUpdateSlice9PlaceholderLayerName(layer);
}

/**
 * Checks whether a sprite instance's name differs from its sprite.
 * @param layer - Layer; placeholders resolve to their sprite instance.
 * @returns Whether the sprite name can be pulled for the layer.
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
 * Checks whether any layer is a sprite instance named differently from its sprite.
 * @param layers - Layers to check.
 * @returns Whether the sprite name can be pulled for at least one layer.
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
 * @param layer - Sprite instance or its slice9 placeholder.
 * @returns Whether the layer was renamed.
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
 * Renames the layers after the sprites of their source atlases.
 * @param layers - Sprite instances or their slice9 placeholders.
 * @returns Number of renamed layers.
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
 * Checks whether the layer is selected or lies inside a selected layer.
 * @param layer - Layer to check.
 * @param selection - Current page selection.
 * @returns Whether the layer is within the selection.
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
 * Checks whether an instance is nested in another, where renaming would add an override.
 * @param layer - Instance to check.
 * @returns Whether the instance is nested inside another instance.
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
 * Collects top-level instances among created layers.
 * @param layer - Created layer.
 * @returns Instances that are not sublayers of other instances.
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
 * Renames a new sprite instance after its sprite if it still has the default name.
 * @param layer - Created instance.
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
 * @param layers - Created layers.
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
