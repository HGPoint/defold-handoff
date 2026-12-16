/**
 * Clones GUI layers or game objects with detached instances and their own atlas.
 * @packageDocumentation
 */

import { pullAtlasOutOfGUI } from "utilities/atlasExtraction";
import { createLayerCopy } from "utilities/exportCopies";
import { isFigmaComponentInstance, isLayerSprite } from "utilities/figma";

/**
 * Plugin data of a layer tree.
 */
type PluginDataSnapshot = {
  values: Record<string, string>,
  children: PluginDataSnapshot[],
}

/**
 * Gap between an original and its clone.
 */
const CLONE_OFFSET = 100;

/**
 * Finds instances in a layer that are not nested in other instances.
 * @param layer - Layer to search.
 * @returns Outermost instances.
 */
function findOutermostInstances(layer: SceneNode): InstanceNode[] {
  let outermostInstances: InstanceNode[] = [];
  if (isFigmaComponentInstance(layer)) {
    outermostInstances = [ layer ];
  } else if ("children" in layer) {
    outermostInstances = layer.children.flatMap(findOutermostInstances);
  }
  return outermostInstances;
}

/**
 * Keeps the instances that are not sprite instances.
 * @param instances - Instances.
 * @returns Instances to detach.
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
 * Records the plugin data of a layer tree, inherited data included.
 * @param layer - Layer.
 * @returns Snapshot.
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
 * @param layer - Layer.
 * @param snapshot - Recorded plugin data.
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
 * Detaches an instance, keeping its tree's plugin data.
 * @param instance - Instance.
 * @returns Replacement frame.
 */
function detachKeepingPluginData(instance: InstanceNode): FrameNode {
  const snapshot = snapshotPluginData(instance);
  const frame = instance.detachInstance();
  restorePluginData(frame, snapshot);
  return frame;
}

/**
 * Detaches every non-sprite instance in a layer, outermost first.
 * @param root - Layer.
 * @returns Layer, or its replacement frame.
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
 * @param clone - Clone.
 * @param original - Original layer.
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
 * Clones a layer beside it with every instance detached.
 * @param layer - GUI component or game object.
 * @returns Clone.
 */
async function createStandaloneClone(layer: SceneNode): Promise<SceneNode> {
  const copy = createLayerCopy(layer);
  placeCloneBeside(copy, layer);
  const clone = await detachComponentInstances(copy);
  return clone;
}

/**
 * Clones GUI components and game objects with their own atlas.
 * @param layers - GUI components and game objects.
 * @returns Clones and the report of the atlas pull-out.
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
