/**
 * Handles changes to the Figma document.
 * @packageDocumentation
 */

import { hasNamePropertyChanged, hasScalePropertyChanged, hasSizePropertyChanged, hasVariantPropertyChanged, isDocumentCreateChange, isDocumentDeleteChange, isDocumentPropertyChange, isFigmaComponent, isFigmaComponentInstance, isFigmaRemoved } from "utilities/figma";
import { removeGUINodeOverridesPluginData, tryRestoreGUINodeOverrides, trySyncGUINodeOverrides } from "utilities/guiOverrides";
import delay from "utilities/delay";
import { isSlice9Layer, isSlice9PlaceholderLayer, tryRefreshSlice9, tryRefreshSlice9SizeMode, tryUpdateSlice9LayerName, tryUpdateSlice9PlaceholderLayerName, tryWrapSlice9PlaceholderComponentRoot } from "utilities/slice9";
import { tryRenameCreatedSpriteInstances } from "utilities/spriteRename";

/**
 * Processes changes to the Figma document.
 * @param event - The document change event.
 */
export function processDocumentChanges(event: DocumentChangeEvent) {
  const { documentChanges } = event;
  processNodeChanges(documentChanges);
  processPropertyChanges(documentChanges);
  tryProcessComponentInstanceChanges(documentChanges);
  tryProcessCreatedLayers(documentChanges);
}

/**
 * Processes node changes.
 * @param changes - The node changes.
 */
function processNodeChanges(changes: DocumentChange[]) {
  changes.forEach(processNodeChange);
}

/**
 * Processes a node change.
 * @param change - The node change.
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
      tryWrapSlice9PlaceholderComponentRoot(node);
    }
    if (!isFigmaRemoved(node) && isFigmaComponentInstance(node)) {
      trySyncGUINodeOverrides(node);
    }
  }
}

/**
 * Processes property changes.
 * @param changes - The property changes.
 */
function processPropertyChanges(changes: DocumentChange[]) {
  changes.forEach(processPropertyChange);
}

/**
 * Processes a property change.
 * @param change - The property change.
 */
function processPropertyChange(change: DocumentChange) {
  if (isDocumentPropertyChange(change)) {
    const { node } = change;
    if (node && !isFigmaRemoved(node)) {
      if (hasNamePropertyChanged(change)) {
        onNamePropertyChange(node);
      }
      if (hasSizePropertyChanged(change)) {
        onSizePropertyChange(node);
      }
      if (hasVariantPropertyChanged(change)) {
        onVariantPropertyChange(node);
      }
      if (hasScalePropertyChanged(change)) {
        onScalePropertyChange(node);
      }
    }
  }
}

/**
 * Handler function for name property changes on a node.
 * @param node - The node with the name property change.
 */
function onNamePropertyChange(node: SceneNode) {
  if (isSlice9PlaceholderLayer(node)) {
    tryUpdateSlice9LayerName(node);
  } else if (isSlice9Layer(node)) {
    tryUpdateSlice9PlaceholderLayerName(node);
  }
}

/**
 * Handler function for variant property changes on a node.
 * @param node - The node with the variant property change.
 */
function onVariantPropertyChange(node: SceneNode) {
  if (isSlice9Layer(node) && isFigmaComponentInstance(node)) {
    tryRefreshSlice9(node);
  }
}

function onScalePropertyChange(node: SceneNode) {
  if (isSlice9Layer(node) || isSlice9PlaceholderLayer(node)) {
    tryRefreshSlice9SizeMode(node);
  }
  figma.notify(`${node.name} was scaled. Use Scale in the Defold Handoff panel to resize this layer.`);
}

function onSizePropertyChange(node: SceneNode) {
  if (isSlice9Layer(node) || isSlice9PlaceholderLayer(node)) {
    tryRefreshSlice9SizeMode(node);
  }
}

/**
 * Attempts to process changes to component instances.
 * @param changes - The document changes.
 */
function tryProcessComponentInstanceChanges(changes: DocumentChange[]) {
  const changedComponentInstances = findChangedComponentInstances(changes);
  if (changedComponentInstances.length) {
    processComponentInstanceChanges(changedComponentInstances);
  }
}

/**
 * Finds unique component instances from document changes.
 * @param changes - The document changes.
 * @returns The unique component instances.
 */
function findChangedComponentInstances(changes: DocumentChange[]) {
  return changes.reduce(changedComponentInstanceReducer, [] as InstanceNode[]);
}

/**
 * Reducer function for finding unique component instances whose variant (component properties) changed.
 * Only such changes can reset the instance's plugin data; other changes (moves, renames, plugin data writes) are ignored.
 * @param instances - The reduced component instances.
 * @param change - The document change.
 * @returns The reduced component instances.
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
 * Processes changes to component instances.
 * @param instances - The component instances to process.
 */
function processComponentInstanceChanges(instances: InstanceNode[]) {
  instances.forEach(tryRestoreGUINodeOverrides);
}


/**
 * Attempts to process layers created locally (pasted, dropped from assets or duplicated).
 * @param changes - The document changes.
 */
function tryProcessCreatedLayers(changes: DocumentChange[]) {
  const createdLayers = findLocallyCreatedLayers(changes);
  if (createdLayers.length) {
    onLayersCreated(createdLayers);
  }
}

/**
 * Finds the layers created by local changes.
 * @param changes - The document changes.
 * @returns The created layers that still exist.
 */
function findLocallyCreatedLayers(changes: DocumentChange[]) {
  return changes.reduce(locallyCreatedLayerReducer, [] as SceneNode[]);
}

/**
 * Reducer function for collecting the layers created by local changes. Changes from collaborators are left to their own plugin sessions.
 * @param layers - The reduced layers.
 * @param change - The document change.
 * @returns The reduced layers.
 */
function locallyCreatedLayerReducer(layers: SceneNode[], change: DocumentChange) {
  if (isDocumentCreateChange(change) && change.origin === "LOCAL") {
    const { node } = change;
    if (!isFigmaRemoved(node)) {
      layers.push(node);
    }
  }
  return layers;
}

/**
 * Handler function for locally created layers. Waits a tick so the selection holds the pasted layers.
 * @param layers - The created layers.
 */
async function onLayersCreated(layers: SceneNode[]) {
  await delay(0);
  await tryRenameCreatedSpriteInstances(layers);
}
