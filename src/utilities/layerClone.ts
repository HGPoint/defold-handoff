/**
 * Makes standalone clones of GUI components and game objects with their own atlas: each clone is placed beside its original,
 * every component instance inside it is detached (sprite instances stay instances), and an atlas is pulled out of the clones,
 * which are switched to it. The clones and the atlas are kept, so they no longer depend on the original components and atlases.
 * @packageDocumentation
 */

import { pullAtlasOutOfGUI } from "utilities/atlasExtraction";
import { createLayerCopy } from "utilities/exportCopies";
import { isFigmaComponentInstance, isLayerSprite } from "utilities/figma";

type PluginDataSnapshot = {
  values: Record<string, string>,
  children: PluginDataSnapshot[],
}

const CLONE_OFFSET = 100;

/**
 * Determines whether an instance sits between the layer and the root (the root included, the layer itself not).
 * @param layer - The layer.
 * @param root - The layer the search started from.
 * @returns True if an ancestor up to the root is an instance, otherwise false.
 */
function hasInstanceAncestorWithin(layer: SceneNode, root: SceneNode): boolean {
  let current: WithNull<BaseNode> = layer;
  let hasInstanceAncestor = false;
  while (!hasInstanceAncestor && current && current !== root) {
    current = current.parent;
    hasInstanceAncestor = !!current && isFigmaComponentInstance(current);
  }
  return hasInstanceAncestor;
}

/**
 * Finds the outermost instances in the root (the root itself, if it is an instance): instances not nested inside another instance.
 * @param root - The layer to search.
 * @returns The outermost instances.
 */
function findOutermostInstances(root: SceneNode): InstanceNode[] {
  const ownInstances = isFigmaComponentInstance(root) ? [ root ] : [];
  const nestedInstances = "findAllWithCriteria" in root ? root.findAllWithCriteria({ types: [ "INSTANCE" ] }) : [];
  const instances = [ ...ownInstances, ...nestedInstances ];
  return instances.filter(instance => !hasInstanceAncestorWithin(instance, root));
}

/**
 * Keeps the instances that are not sprite instances: sprites must stay instances of their atlas.
 * @param instances - The instances.
 * @returns The instances to detach.
 */
async function filterDetachableInstances(instances: InstanceNode[]): Promise<InstanceNode[]> {
  const detachableInstances: InstanceNode[] = [];
  for (const instance of instances) {
    const isSprite = await isLayerSprite(instance);
    if (!isSprite) {
      detachableInstances.push(instance);
    }
  }
  return detachableInstances;
}

/**
 * Records the plugin data of the layer and, pairwise, its descendants (including data an instance shows from its main component).
 * @param layer - The layer.
 * @returns The snapshot.
 */
function snapshotPluginData(layer: SceneNode): PluginDataSnapshot {
  const keys = layer.getPluginDataKeys();
  const entries = keys.map(key => [ key, layer.getPluginData(key) ]);
  const values = Object.fromEntries(entries);
  const layerChildren = "children" in layer ? layer.children : [];
  const children = layerChildren.map(snapshotPluginData);
  return { values, children };
}

/**
 * Gives the layer and, pairwise, its descendants the recorded plugin data they lost.
 * @param layer - The layer.
 * @param snapshot - The recorded plugin data.
 */
function restorePluginData(layer: SceneNode, snapshot: PluginDataSnapshot) {
  Object.entries(snapshot.values).forEach(([ key, value ]) => {
    if (!layer.getPluginData(key)) {
      layer.setPluginData(key, value);
    }
  });
  const layerChildren = "children" in layer ? layer.children : [];
  if (layerChildren.length === snapshot.children.length) {
    layerChildren.forEach((child, index) => { restorePluginData(child, snapshot.children[index]); });
  }
}

/**
 * Detaches the instance, keeping its plugin data (GUI node and game object settings) and that of its content.
 * @param instance - The instance.
 * @returns The frame that replaced the instance.
 */
function detachKeepingPluginData(instance: InstanceNode): FrameNode {
  const snapshot = snapshotPluginData(instance);
  const frame = instance.detachInstance();
  restorePluginData(frame, snapshot);
  return frame;
}

/**
 * Detaches every component instance in the layer (the layer itself included), outermost first, until only sprite instances are left.
 * @param root - The layer.
 * @returns The layer, or the frame that replaced it if it was an instance.
 */
async function detachComponentInstances(root: SceneNode): Promise<SceneNode> {
  let currentRoot = root;
  let detachedCount = 1;
  while (detachedCount > 0) {
    const instances = findOutermostInstances(currentRoot);
    const detachableInstances = await filterDetachableInstances(instances);
    detachableInstances.forEach(instance => {
      const frame = detachKeepingPluginData(instance);
      if (instance === currentRoot) {
        currentRoot = frame;
      }
    });
    detachedCount = detachableInstances.length;
  }
  return currentRoot;
}

/**
 * Moves the clone to the right of the original, top-aligned with it.
 * @param clone - The clone.
 * @param original - The original layer.
 */
function placeCloneBeside(clone: SceneNode, original: SceneNode) {
  const originalBox = original.absoluteBoundingBox;
  const cloneBox = clone.absoluteBoundingBox;
  if (originalBox && cloneBox) {
    clone.x += originalBox.x + originalBox.width + CLONE_OFFSET - cloneBox.x;
    clone.y += originalBox.y - cloneBox.y;
  }
}

/**
 * Creates a standalone clone of the layer: copied beside it with the same name and settings, with every component instance detached.
 * @param layer - The GUI component or game object.
 * @returns The clone.
 */
async function createStandaloneClone(layer: SceneNode): Promise<SceneNode> {
  const copy = createLayerCopy(layer);
  placeCloneBeside(copy, layer);
  const clone = await detachComponentInstances(copy);
  return clone;
}

/**
 * Clones GUI components and game objects with their own atlas. Each clone keeps the original name, has its component instances detached
 * and is switched to a new atlas, named like a pulled-out atlas, holding its sprites and graphics. The originals are left as they are.
 * @param layers - The GUI components and game objects.
 * @returns The clones and the report of the atlas pull-out.
 */
export async function cloneLayersWithAtlas(layers: SceneNode[]): Promise<LayerCloneResult> {
  const clones: SceneNode[] = [];
  for (const layer of layers) {
    const clone = await createStandaloneClone(layer);
    clones.push(clone);
  }
  const report = await pullAtlasOutOfGUI(clones, { followInstances: false, switchesLayersToAtlas: true });
  return { report, clones };
}
