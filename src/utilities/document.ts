/**
 * Reacts to Figma document changes.
 * @packageDocumentation
 */

import { hasNamePropertyChanged, hasScalePropertyChanged, hasSizePropertyChanged, hasVariantPropertyChanged, isDocumentCreateChange, isDocumentDeleteChange, isDocumentPropertyChange, isFigmaComponent, isFigmaComponentInstance, isFigmaRemoved } from "utilities/figma";
import { removeGUINodeOverridesPluginData, tryRestoreGUINodeOverrides, trySyncGUINodeOverrides } from "utilities/guiOverrides";
import delay from "utilities/delay";
import { processError } from "utilities/error";
import { isSlice9Layer, isSlice9PlaceholderLayer, tryNormalizeSlice9Placeholder, tryRefreshSlice9, tryRefreshSlice9SizeMode, tryUpdateSlice9LayerName, tryUpdateSlice9PlaceholderLayerName, tryWrapSlice9PlaceholderComponentRoot } from "utilities/slice9";
import { tryRenameCreatedSpriteInstances } from "utilities/spriteRename";

/**
 * Checks whether a change was made by the user running the plugin, not by another user in the file.
 * @param change - Document change.
 * @returns Whether the change is local.
 */
function isLocalDocumentChange(change: DocumentChange): boolean {
  return change.origin === "LOCAL";
}

/**
 * Handles a document change event. Other users' changes are left to their own plugin, so two plugins never react to the same edit.
 * @param event - Change event.
 */
export function processDocumentChanges(event: DocumentChangeEvent) {
  const { documentChanges } = event;
  const localChanges = documentChanges.filter(isLocalDocumentChange);
  processNodeChanges(localChanges);
  processPropertyChanges(localChanges);
  tryProcessComponentInstanceChanges(localChanges);
  tryProcessCreatedLayers(localChanges);
}

/**
 * Handles node changes.
 * @param changes - Node changes.
 */
function processNodeChanges(changes: DocumentChange[]) {
  changes.forEach(processNodeChange);
}

/**
 * Handles a node change.
 * @param change - Node change.
 */
function processNodeChange(change: DocumentChange) {
  if (isDocumentDeleteChange(change)) {
    const { node } = change;
    if (isFigmaRemoved(node)) {
      removeGUINodeOverridesPluginData(node);
    }
  }
  if (isDocumentCreateChange(change)) {
    const { node } = change;
    if (!isFigmaRemoved(node) && isFigmaComponent(node)) {
      tryWrapSlice9PlaceholderComponentRoot(node)
        .catch(processError);
    }
    if (!isFigmaRemoved(node) && isFigmaComponentInstance(node)) {
      trySyncGUINodeOverrides(node)
        .catch(processError);
    }
  }
}

/**
 * Handles property changes.
 * @param changes - Property changes.
 */
function processPropertyChanges(changes: DocumentChange[]) {
  changes.forEach(processPropertyChange);
}

/**
 * Dispatches a property change to its handler.
 * @param change - Property change.
 */
function processPropertyChange(change: DocumentChange) {
  if (isDocumentPropertyChange(change)) {
    const { node } = change;
    if (node && !isFigmaRemoved(node)) {
      const scaled = hasScalePropertyChanged(change);
      if (hasNamePropertyChanged(change)) {
        onNamePropertyChange(node);
      }
      if (hasSizePropertyChanged(change) && !scaled) {
        onSizePropertyChange(node);
      }
      if (hasVariantPropertyChanged(change)) {
        onVariantPropertyChange(node);
      }
      if (scaled) {
        onScalePropertyChange(node);
      }
    }
  }
}

/**
 * Handles a renamed node.
 * @param node - Renamed node.
 */
function onNamePropertyChange(node: SceneNode) {
  if (isSlice9PlaceholderLayer(node)) {
    tryUpdateSlice9LayerName(node);
  } else if (isSlice9Layer(node)) {
    tryUpdateSlice9PlaceholderLayerName(node);
  }
}

/**
 * Handles a variant property change.
 * @param node - Changed node.
 */
function onVariantPropertyChange(node: SceneNode) {
  if (isSlice9Layer(node) && isFigmaComponentInstance(node)) {
    tryRefreshSlice9(node)
      .catch(processError);
  }
}

/**
 * Handles a node scaled with the Scale tool.
 * @param node - Scaled node.
 */
function onScalePropertyChange(node: SceneNode) {
  if (isSlice9PlaceholderLayer(node)) {
    tryNormalizeSlice9Placeholder(node)
      .then(normalized => onSlice9PlaceholderNormalized(node, normalized))
      .catch(processError);
  } else if (isSlice9Layer(node)) {
    tryRefreshSlice9SizeMode(node)
      .catch(processError);
  } else {
    figma.notify(`${node.name} was scaled. Use Scale in the Defold Handoff panel to resize this layer.`);
  }
}

/**
 * Refreshes the size mode of a redrawn slice 9 placeholder and explains the resize.
 * @param node - Placeholder.
 * @param normalized - Whether it was redrawn.
 */
function onSlice9PlaceholderNormalized(node: SceneNode, normalized: boolean) {
  if (!isFigmaRemoved(node)) {
    tryRefreshSlice9SizeMode(node)
      .catch(processError);
  }
  if (normalized) {
    figma.notify(`${node.name} was resized; its slice 9 corners keep their size. Use Scale in the Defold Handoff panel to scale it in Defold.`);
  }
}

/**
 * Refreshes the slice 9 size mode of a resized node.
 * @param node - Resized node.
 */
function onSizePropertyChange(node: SceneNode) {
  if (isSlice9Layer(node) || isSlice9PlaceholderLayer(node)) {
    tryRefreshSlice9SizeMode(node)
      .catch(processError);
  }
}

/**
 * Handles instances whose variant changed.
 * @param changes - Document changes.
 */
function tryProcessComponentInstanceChanges(changes: DocumentChange[]) {
  const changedComponentInstances = findChangedComponentInstances(changes);
  if (changedComponentInstances.length) {
    processComponentInstanceChanges(changedComponentInstances);
  }
}

/**
 * Finds unique instances whose variant changed.
 * @param changes - Document changes.
 * @returns Instances.
 */
function findChangedComponentInstances(changes: DocumentChange[]) {
  return changes.reduce(changedComponentInstanceReducer, [] as InstanceNode[]);
}

/**
 * Adds an instance whose variant changed.
 * @param instances - Instances so far.
 * @param change - Document change.
 * @returns Instances.
 */
function changedComponentInstanceReducer(instances: InstanceNode[], change: DocumentChange) {
  if (isDocumentPropertyChange(change) && hasVariantPropertyChanged(change)) {
    const { node } = change;
    if (!isFigmaRemoved(node) && isFigmaComponentInstance(node) && !instances.includes(node)) {
      instances.push(node);
    }
  }
  return instances;
}

/**
 * Restores overrides on changed instances.
 * @param instances - Changed instances.
 */
function processComponentInstanceChanges(instances: InstanceNode[]) {
  instances.forEach(tryRestoreGUINodeOverrides);
}


/**
 * Handles created layers (pasted, dropped or duplicated).
 * @param changes - Document changes.
 */
function tryProcessCreatedLayers(changes: DocumentChange[]) {
  const createdLayers = findCreatedLayers(changes);
  if (createdLayers.length) {
    onLayersCreated(createdLayers)
      .catch(processError);
  }
}

/**
 * Finds existing layers created by the changes.
 * @param changes - Document changes.
 * @returns Layers.
 */
function findCreatedLayers(changes: DocumentChange[]) {
  return changes.reduce(createdLayerReducer, [] as SceneNode[]);
}

/**
 * Adds a layer created by a change.
 * @param layers - Layers so far.
 * @param change - Document change.
 * @returns Layers.
 */
function createdLayerReducer(layers: SceneNode[], change: DocumentChange) {
  if (isDocumentCreateChange(change)) {
    const { node } = change;
    if (!isFigmaRemoved(node)) {
      layers.push(node);
    }
  }
  return layers;
}

/**
 * Handles locally created layers.
 * @param layers - Created layers.
 */
async function onLayersCreated(layers: SceneNode[]) {
  await delay(0);
  await tryRenameCreatedSpriteInstances(layers);
}
