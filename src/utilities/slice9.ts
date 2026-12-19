/**
 * Slice 9 layers and their placeholders.
 * @packageDocumentation
 */

import { resolvePluginDataKey } from "utilities/data";
import { findClosestFigmaComponentInstance, findFigmaLayerReflection, findMainFigmaComponent, getPluginData, hasChildren, isFigmaBox, isFigmaComponentInstance, isFigmaFrame, isLayerExportable, isLayerGameObject, isLayerGUINode, isLayerSprite, isVisible, removePluginData, setPluginData } from "utilities/figma";
import { GAME_OBJECT_UPDATE_PIPELINE, getGameObjectPluginData } from "utilities/gameCollection";
import config from "config/config.json";
import { SLICE9_SIZE_MODE, SLICE9_SERVICE_FRAME_PREFIX } from "config/constants";
import { getGUINodePluginData, GUI_UPDATE_PIPELINE, resolveGUIInheritedScaleFactor } from "utilities/gui";
import { inferSizeMode } from "utilities/inference";
import { areVectorsEqual, isZeroVector, vector4 } from "utilities/math";
import { parseSlice9CellBorders, resolveSlice9CellPlans } from "utilities/slice9Cells";
import { areScalesEqual, measureSlice9Scale, reconcileSlice9, scaleSlice9 } from "utilities/slice9Scale";
import { createIdentityTransform, isIdentityLinearTransform, multiplyTransforms } from "utilities/transform";
import { runUpdatePipeline } from "utilities/updatePipeline";

/**
 * Gets the slice 9 layer for a placeholder, or the layer itself.
 * @param layer - Layer or placeholder.
 * @returns Original layer.
 */
export function ensureOriginalLayer(layer: BaseNode): BaseNode {
  if (isSlice9PlaceholderLayer(layer)) {
    const slice9Layer = findSlice9Layer(layer);
    if (slice9Layer) {
      return slice9Layer;
    }
  }
  return layer;
}

/**
 * Gets the placeholder for a slice 9 layer, or the layer itself.
 * @param layer - Layer.
 * @returns Layer to act on.
 */
export function ensureActionableLayer(layer: BaseNode): BaseNode {
  if (isFigmaBox(layer) && isSlice9Layer(layer)) {
    const slice9PlaceholderLayer = findSlice9PlaceholderLayer(layer);
    if (slice9PlaceholderLayer) {
      return slice9PlaceholderLayer;
    }
  }
  return layer;
}

/**
 * Checks whether a layer is a slice9 layer.
 * @param layer - Layer to check.
 * @returns Whether the layer is a slice9 layer.
 */
export function isSlice9Layer(layer: SceneNode): layer is InstanceNode {
  return isFigmaComponentInstance(layer) && !!getPluginData(layer, "defoldSlice9");
}

/**
 * Checks whether a slice 9 layer is hidden behind a visible placeholder.
 * @param layer - Layer.
 * @returns Whether it is in use.
 */
export function isUsedSlice9Layer(layer: SceneNode): layer is InstanceNode {
  if (isSlice9Layer(layer)) {
    const placeholder = findSlice9PlaceholderLayer(layer);
    if (placeholder) {
      return isVisible(placeholder) && !layer.visible;
    }
  }
  return false;
}

/**
 * Checks whether a layer is a slice9 placeholder frame by its name.
 * @param layer - Layer to check.
 * @returns Whether the layer is a slice9 placeholder frame.
 */
export function isSlice9PlaceholderLayer(layer: BaseNode): layer is FrameNode {
  return layer.name.endsWith("-slice9Placeholder");
}

/**
 * Checks whether a layer is named like a slice 9 placeholder.
 * @param layer - Layer.
 * @returns Whether the name matches.
 */
export function maybeSlice9PlaceholderLayer(layer: BaseNode) {
  return layer.name.endsWith("-slice9Placeholder");
}

/**
 * Checks whether a layer is a slice9 service frame by its name.
 * @param layer - Layer to check.
 * @returns Whether the layer is a slice9 service frame.
 */
export function isSlice9ServiceLayer(layer: SceneNode): layer is FrameNode {
  return layer.name.startsWith(SLICE9_SERVICE_FRAME_PREFIX);
}

/**
 * Locates the original layer corresponding to a slice9 placeholder frame.
 * @param placeholder - Slice9 placeholder frame to find the original layer for.
 * @returns Original layer if found.
 */
export function findSlice9Layer(placeholder: FrameNode): WithNull<InstanceNode> {
  const { children } = placeholder;
  const layer = children.find(isSlice9Layer);
  if (layer) {
    return layer;
  }
  return null;
}

/**
 * Locates the placeholder frame corresponding to a slice9 layer.
 * @param layer - Layer to find the placeholder for.
 * @returns Placeholder layer if found.
 */
export function findSlice9PlaceholderLayer(layer: SceneNode): WithNull<FrameNode> {
  const { parent: placeholder } = layer;
  if (placeholder && isSlice9PlaceholderLayer(placeholder)) {
    return placeholder;
  }
  return null;
}

/**
 * Finds the original slice 9 layer for a placeholder.
 * @param layer - Slice 9 layer or placeholder.
 * @returns Original slice9 layer if found.
 */
export async function findOriginalSlice9Layer(layer: SceneNode): Promise<WithNull<InstanceNode>> {
  const placeholderLayer = isSlice9PlaceholderLayer(layer) ? layer : findSlice9PlaceholderLayer(layer);
  if (placeholderLayer) {
    const placeholderComponent = findClosestFigmaComponentInstance(placeholderLayer);
    if (placeholderComponent) {
      const mainComponent = await findMainFigmaComponent(placeholderComponent);
      if (mainComponent) {
        const reflection = findFigmaLayerReflection(mainComponent, placeholderLayer);
        if (reflection && isFigmaFrame(reflection)) {
          const originalReflectedSlice9Layer = findSlice9Layer(reflection);
          if (originalReflectedSlice9Layer) {
            return originalReflectedSlice9Layer;
          }
        }
      }
    }
  }
  const originalSlice9Layer = isSlice9PlaceholderLayer(layer) ? findSlice9Layer(layer) : layer;
  if (originalSlice9Layer && isSlice9Layer(originalSlice9Layer)) {
    return originalSlice9Layer;
  }
  return null;
}

/**
 * Creates a slice9 placeholder for a layer with specified slice9 values.
 * @param layer - Layer to create the placeholder for.
 * @param slice9 - Slice9 values.
 * @returns Slice9 placeholder frame.
 */
export async function createSlice9Placeholder(layer: InstanceNode, slice9: Vector4) {
  const placeholder = createSlice9PlaceholderFrame(layer);
  layer.x = 0;
  layer.y = 0;
  tryMoveSlice9InstanceTransformToPlaceholder(layer, placeholder);
  const displayedScale = resolveSlice9DisplayedScale(layer);
  const displayedSlice9 = scaleSlice9(slice9, displayedScale);
  await createSlice9ServiceFrames(placeholder, layer, displayedSlice9);
  layer.visible = false;
  layer.locked = true;
  setPluginData(layer, { defoldSlice9: true });
  return placeholder;
}

/**
 * Creates a slice9 placeholder frame for a layer.
 * @param layer - Layer to create the placeholder for.
 * @returns Placeholder frame.
 */
function createSlice9PlaceholderFrame(layer: InstanceNode) {
  const { parent } = layer;
  const hierarchyPosition = parent ? parent.children.indexOf(layer) : 0;
  const absolutePosition = layer.layoutPositioning === "ABSOLUTE";
  const { width, height, x, y } = layer;
  const placeholder = figma.createFrame();
  placeholder.name = `${layer.name}-slice9Placeholder`;
  placeholder.x = x;
  placeholder.y = y;
  placeholder.resizeWithoutConstraints(width, height);
  placeholder.constraints = { horizontal: "STRETCH", vertical: "STRETCH" };
  placeholder.fills = [];
  parent?.insertChild(hierarchyPosition, placeholder);
  placeholder.layoutPositioning = absolutePosition ? "ABSOLUTE" : "AUTO";
  placeholder.appendChild(layer);
  layer.constraints = { horizontal: "MIN", vertical: "MIN" };
  return placeholder;
}

/**
 * Moves the instance's rotation and flips onto its placeholder, so the placeholder, which export reads, carries them and the corner frames are drawn from the unrotated image.
 * @param layer - Slice 9 layer inside the placeholder.
 * @param placeholder - Slice 9 placeholder frame.
 */
function tryMoveSlice9InstanceTransformToPlaceholder(layer: InstanceNode, placeholder: FrameNode) {
  const { relativeTransform: instanceTransform } = layer;
  if (!isIdentityLinearTransform(instanceTransform)) {
    const { relativeTransform: placeholderTransform } = placeholder;
    const combinedTransform = multiplyTransforms(placeholderTransform, instanceTransform);
    placeholder.relativeTransform = combinedTransform;
    layer.relativeTransform = createIdentityTransform();
  }
}

/**
 * Creates the slice 9 service frames of a placeholder.
 * @param placeholder - Slice 9 placeholder frame.
 * @param layer - Slice 9 layer the frames show.
 * @param slice9 - Borders at the displayed scale.
 */
async function createSlice9ServiceFrames(placeholder: FrameNode, layer: InstanceNode, slice9: Vector4) {
  const plans = resolveSlice9CellPlans(slice9, layer, placeholder);
  const creations = plans.map(plan => createSlice9ServiceFrame(placeholder, layer, plan));
  await Promise.all(creations);
}

/**
 * Creates one service frame: renders the layer into an image fill, then fits the frame to the placeholder.
 * @param placeholder - Slice 9 placeholder frame.
 * @param layer - Slice 9 layer the frame shows.
 * @param plan - Frame plan.
 * @returns Service frame.
 */
async function createSlice9ServiceFrame(placeholder: FrameNode, layer: InstanceNode, plan: Slice9CellPlan) {
  const { name, horizontal, vertical, scaleMode } = plan;
  const frame = figma.createFrame();
  frame.resize(horizontal.size, vertical.size);
  frame.x = horizontal.offset;
  frame.y = vertical.offset;
  frame.constraints = { horizontal: horizontal.constraint, vertical: vertical.constraint };
  const clone = layer.clone();
  clone.x = horizontal.cloneOffset;
  clone.y = vertical.cloneOffset;
  frame.appendChild(clone);
  const bytes = await clone.exportAsync({ format: "PNG" });
  const fillImage = figma.createImage(bytes);
  frame.fills = [{ type: "IMAGE", scaleMode, imageHash: fillImage.hash }];
  clone.remove();
  placeholder.appendChild(frame);
  frame.name = name;
  frame.locked = true;
  frame.resize(horizontal.finalSize, vertical.finalSize);
  frame.x = horizontal.finalOffset;
  frame.y = vertical.finalOffset;
  return frame;
}

/**
 * Attempts to refresh the slice9 layer.
 * @param layer - Layer to try to refresh.
 */
export async function tryRefreshSlice9(layer: InstanceNode) {
  const pluginDataKey = resolvePluginDataKey(layer);
  if (pluginDataKey) {
    const pluginData = getPluginData(layer, pluginDataKey);
    if (pluginData) {
      const { slice9 } = pluginData;
      await tryRefreshSlice9Placeholder(layer, slice9);
    }
  }
}

/**
 * Attempts to refresh the slice9 placeholder.
 * @param layer - Layer to try to refresh the slice9 placeholder for.
 * @param slice9 - Slice9 values.
 * @param oldSlice9 - Old slice9 values.
 */
export async function tryRefreshSlice9Placeholder(layer: ExportableLayer, slice9?: Vector4, oldSlice9?: Vector4) {
  if (isFigmaComponentInstance(layer) && shouldRefreshSlice9Placeholder(slice9, oldSlice9)) {
    refreshSlice9Placeholder(layer, slice9);
  }
}

/**
 * Checks whether the slice9 placeholder should be refreshed.
 * @param slice9 - New slice9 values.
 * @param oldSlice9 - Old slice9 values.
 * @returns Whether the slice9 placeholder should be refreshed.
 */
function shouldRefreshSlice9Placeholder(slice9?: Vector4, oldSlice9?: Vector4): slice9 is Vector4 {
  return !!slice9 && (!oldSlice9 || !areVectorsEqual(oldSlice9, slice9));
}

/**
 * Refreshes the slice9 placeholder for a layer with new slice9 values.
 * @param layer - Layer to refresh the slice9 placeholder for.
 * @param slice9 - New slice9 values.
 */
async function refreshSlice9Placeholder(layer: InstanceNode, slice9: Vector4) {
  if (isSlice9Layer(layer)) {
    if (isZeroVector(slice9)) {
      removeSlice9Placeholder(layer);
    } else {
      updateSlice9Placeholder(layer, slice9);
    }
  } else if (!isZeroVector(slice9) && await isLayerSprite(layer)) {
    createSlice9Placeholder(layer, slice9);
  }
}

/**
 * Removes the slice9 placeholder and associated slice9 service frames.
 * @param layer - Layer to remove the slice9 placeholder for.
 */
async function removeSlice9Placeholder(layer: InstanceNode) {
  const placeholder = findSlice9PlaceholderLayer(layer);
  if (placeholder) {
    const { parent, children } = placeholder;
    if (parent) {
      children.forEach(child => removeSlice9PlaceholderComponentLayer(child, placeholder, parent));
      removePluginData(layer, "defoldSlice9");
      placeholder.remove();
    }
  }
}

/**
 * Removes a slice9 placeholder component layer.
 * @param layer - Layer to remove the slice9 placeholder for.
 * @param placeholder - Slice9 placeholder frame.
 * @param parent - Parent frame of the placeholder.
 */
function removeSlice9PlaceholderComponentLayer(layer: SceneNode, placeholder: FrameNode, parent: BaseNode & ChildrenMixin) {
  if (isSlice9ServiceLayer(layer)) {
    layer.remove();
  } else {
    unwrapSlice9Layer(layer, placeholder, parent);
  }
}

/**
 * Unwraps a slice9 layer from a slice9 placeholder.
 * @param layer - Layer to unwrap.
 * @param placeholder - Slice9 placeholder frame.
 * @param parent - Parent frame of the placeholder.
 */
function unwrapSlice9Layer(layer: SceneNode, placeholder: FrameNode, parent: BaseNode & ChildrenMixin) {
  const { x, y, width, height } = placeholder;
  layer.x = x + (width - layer.width) / 2;
  layer.y = y + (height - layer.height) / 2;
  layer.locked = false;
  layer.visible = true;
  parent.appendChild(layer);
}

/**
 * Updates the slice9 placeholder with new slice9 values.
 * @param layer - Layer to update the slice9 placeholder for.
 * @param slice9 - New slice9 values.
 */
async function updateSlice9Placeholder(layer: InstanceNode, slice9: Vector4) {
  const placeholder = findSlice9PlaceholderLayer(layer);
  if (placeholder) {
    tryMoveSlice9InstanceTransformToPlaceholder(layer, placeholder);
    const overscale = measureSlice9PlaceholderOverscale(layer, slice9);
    if (overscale !== null) {
      resetSlice9InstanceScale(layer, overscale);
    }
    removeSlice9ServiceFrames(placeholder);
    layer.visible = true;
    const displayedScale = resolveSlice9DisplayedScale(layer);
    const displayedSlice9 = scaleSlice9(slice9, displayedScale);
    await createSlice9ServiceFrames(placeholder, layer, displayedSlice9);
    layer.visible = false;
  }
}

/**
 * Removes slice9 service frames from a slice9 placeholder.
 * @param placeholder - Slice9 placeholder frame.
 */
function removeSlice9ServiceFrames(placeholder: FrameNode) {
  const { children } = placeholder;
  children.forEach(tryRemoveSlice9ServiceFrame);
}

/**
 * Attempts to remove a slice9 service frame.
 * @param layer - Layer to try to remove as a slice9 service frame.
 */
function tryRemoveSlice9ServiceFrame(layer: SceneNode) {
  if (isSlice9ServiceLayer(layer)) {
    layer.remove();
  }
}

/**
 * Redraws a layer's slice 9 placeholder, if possible.
 * @param layer - Layer.
 * @param pluginDataKey - Plugin data key holding slice 9.
 */
export async function tryRestoreSlice9Placeholder(layer: SceneNode, pluginDataKey: "defoldGUINode" | "defoldGameObject") {
  const originalLayer = await findOriginalSlice9Layer(layer);
  if (originalLayer) {
    const pluginData = getPluginData(originalLayer, pluginDataKey);
    const slice9 = inferPlaceholderSlice9(originalLayer, pluginData?.slice9);
    if (slice9) {
      await restoreSlice9LayerData(originalLayer, slice9, pluginDataKey, SLICE9_SIZE_MODE);
      await tryRefreshSlice9Placeholder(originalLayer, slice9);
    }
  }
}


/**
 * Restores slice 9 data on a layer and its children, if possible.
 * @param layer - Layer.
 * @param pluginDataKey - Plugin data key holding slice 9.
 */
export async function tryRestoreSlice9LayerData(layer: SceneNode, pluginDataKey: "defoldGUINode" | "defoldGameObject") {
  if (isFigmaBox(layer)) {
    if (isSlice9PlaceholderLayer(layer)) {
      const originalLayer = findSlice9Layer(layer);
      if (originalLayer) {
        const slice9 = parseSlice9Data(layer);
        if (slice9) {
          await restoreSlice9LayerData(originalLayer, slice9, pluginDataKey);
        }
      }
    }
    if (hasChildren(layer)) {
      for (const child of layer.children) {
        if (isFigmaBox(child)) {
          await tryRestoreSlice9LayerData(child, pluginDataKey);
        }
      }
    }
  }
}

/**
 * Reads slice 9 borders from a layer.
 * @param layer - Layer possibly containing the slice9 data.
 * @returns Borders, or null.
 */
export function parseSlice9Data(layer: SceneNode): WithNull<Vector4> {
  if (isLayerExportable(layer)) {
    const placeholder = findSlice9PlaceholderLayer(layer);
    if (placeholder) {
      const slice9 = vector4(0);
      const { children } = placeholder;
      for (const child of children) {
        if (isSlice9ServiceLayer(child)) {
          const { x, y, z, w } = parseSlice9CellBorders(child.name, child);
          slice9.x = x || slice9.x;
          slice9.y = y || slice9.y;
          slice9.z = z || slice9.z;
          slice9.w = w || slice9.w;
        }
      }
      return slice9;
    }
  }
  return null;
}

/**
 * Gets the scale a slice 9 layer is shown at in Figma.
 * @param layer - Slice 9 layer (the instance inside the placeholder).
 * @returns Scale the layer is shown at.
 */
function resolveSlice9DisplayedScale(layer: SceneNode): number {
  let displayedScale = 1;
  if (isLayerGUINode(layer)) {
    const pluginData = getPluginData(layer, "defoldGUINode");
    const ownScaleFactor = pluginData?.scale_factor || config.guiNodeDefaultSpecialValues.scale_factor;
    const inheritedScaleFactor = resolveGUIInheritedScaleFactor(layer);
    displayedScale = ownScaleFactor * inheritedScaleFactor;
  }
  return displayedScale;
}

/**
 * Infers the slice 9 borders from the layer's placeholder.
 * @param layer - Slice 9 layer (the instance inside the placeholder).
 * @param storedSlice9 - Borders stored on the layer, if any.
 * @returns Borders, or null if the layer has no placeholder.
 */
export function inferPlaceholderSlice9(layer: SceneNode, storedSlice9?: Vector4): WithNull<Vector4> {
  const measuredSlice9 = parseSlice9Data(layer);
  let slice9: WithNull<Vector4> = null;
  if (measuredSlice9) {
    const displayedScale = resolveSlice9DisplayedScale(layer);
    const reconciled = reconcileSlice9(measuredSlice9, storedSlice9, displayedScale);
    slice9 = reconciled.slice9;
  }
  return slice9;
}

/**
 * Measures how much larger a placeholder is drawn than its node's scale.
 * @param layer - Slice 9 instance inside the placeholder.
 * @param slice9 - Stored borders.
 * @returns Extra scale, or null if none or not uniform.
 */
function measureSlice9PlaceholderOverscale(layer: InstanceNode, slice9: Vector4): WithNull<number> {
  const measuredSlice9 = parseSlice9Data(layer);
  const cornerScale = measuredSlice9 ? measureSlice9Scale(measuredSlice9, slice9) : null;
  const displayedScale = resolveSlice9DisplayedScale(layer);
  const overscaled = cornerScale !== null && !areScalesEqual(cornerScale, displayedScale);
  return overscaled ? cornerScale / displayedScale : null;
}

/**
 * Restores a slice 9 instance's size from before its placeholder was scaled.
 * @param layer - Slice 9 instance.
 * @param overscale - How much the placeholder was scaled.
 */
function resetSlice9InstanceScale(layer: InstanceNode, overscale: number) {
  layer.rescale(1 / overscale);
  layer.x = 0;
  layer.y = 0;
}

/**
 * Turns a Scale-tool change of a placeholder into a resize.
 * @param layer - Scaled placeholder.
 * @returns Whether the placeholder was redrawn.
 */
export async function tryNormalizeSlice9Placeholder(layer: SceneNode): Promise<boolean> {
  const originalLayer = ensureOriginalLayer(layer);
  let normalized = false;
  if (isFigmaComponentInstance(originalLayer) && isSlice9Layer(originalLayer)) {
    const pluginDataKey = resolvePluginDataKey(originalLayer);
    const pluginData = pluginDataKey ? getPluginData(originalLayer, pluginDataKey) : null;
    const slice9 = pluginData?.slice9;
    const overscale = slice9 && !isZeroVector(slice9) ? measureSlice9PlaceholderOverscale(originalLayer, slice9) : null;
    if (slice9 && overscale !== null) {
      await updateSlice9Placeholder(originalLayer, slice9);
      normalized = true;
    }
  }
  return normalized;
}

/**
 * Restores a layer's slice 9 data.
 * @param layer - Layer.
 * @param slice9 - Slice 9 borders.
 * @param pluginDataKey - Plugin data key holding slice 9.
 * @param sizeMode - Size mode to store along with the borders; the stored one is kept when omitted.
 */
export async function restoreSlice9LayerData(layer: InstanceNode, slice9: Vector4, pluginDataKey: "defoldGUINode" | "defoldGameObject", sizeMode?: SizeMode) {
  setPluginData(layer, { defoldSlice9: true });
  const sizeModeData = sizeMode ? { size_mode: sizeMode } : {};
  if (pluginDataKey === "defoldGUINode") {
    const guiNodeData = getGUINodePluginData(layer);
    const pluginData = { "defoldGUINode": { ...guiNodeData, slice9, ...sizeModeData } };
    setPluginData(layer, pluginData);
  } else if (pluginDataKey === "defoldGameObject") {
    const gameObjectData = await getGameObjectPluginData(layer);
    const pluginData = { "defoldGameObject": { ...gameObjectData, slice9, ...sizeModeData } };
    setPluginData(layer, pluginData);
  }
}

/**
 * Attempts to update the original layer name based on the placeholder layer name.
 * @param placeholderLayer - Placeholder layer.
 */
export function tryUpdateSlice9LayerName(placeholderLayer: FrameNode) {
  const layer = findSlice9Layer(placeholderLayer);
  if (layer) {
    updateSlice9LayerName(layer, placeholderLayer);
  }
}

/**
 * Renames a slice 9 layer after its placeholder.
 * @param layer - Slice 9 layer.
 * @param placeholderLayer - Placeholder.
 */
function updateSlice9LayerName(layer: InstanceNode, placeholderLayer: FrameNode) {
  const name = parseSlice9LayerName(placeholderLayer);
  layer.name = name;
}

/**
 * Gets the slice 9 layer name from its placeholder name.
 * @param placeholderLayer - Placeholder.
 * @returns Layer name.
 */
function parseSlice9LayerName(placeholderLayer: FrameNode) {
  const { name } = placeholderLayer;
  const newName = name.replace("-slice9Placeholder", "");
  return newName;
}

/**
 * Renames a layer's placeholder after it, if it has one.
 * @param layer - Slice 9 layer.
 */
export function tryUpdateSlice9PlaceholderLayerName(layer: InstanceNode) {
  const placeholder = findSlice9PlaceholderLayer(layer);
  if (placeholder) {
    updateSlice9PlaceholderLayerName(placeholder, layer);
  }
}

/**
 * Renames a placeholder after its slice 9 layer.
 * @param placeholder - Placeholder.
 * @param layer - Slice 9 layer.
 */
function updateSlice9PlaceholderLayerName(placeholder: FrameNode, layer: InstanceNode) {
  const name = layer.name;
  placeholder.name = `${name}-slice9Placeholder`;
}

/**
 * Re-infers and stores the size mode of a slice 9 layer.
 * @param layer - Layer or placeholder.
 */
export async function tryRefreshSlice9SizeMode(layer: SceneNode) {
  const originalLayer = ensureOriginalLayer(layer);
  if (originalLayer && isFigmaBox(originalLayer)) {
    const sizeMode = await inferSizeMode(originalLayer);
    if (isLayerGUINode(originalLayer)) {
      const data = getGUINodePluginData(originalLayer);
      const update = { ...data, size_mode: sizeMode };
      runUpdatePipeline(GUI_UPDATE_PIPELINE, originalLayer, update);
    } else if (isLayerGameObject(originalLayer)) {
      const data = await getGameObjectPluginData(originalLayer);
      const update = { ...data, size_mode: sizeMode };
      runUpdatePipeline(GAME_OBJECT_UPDATE_PIPELINE, originalLayer, update);
    }
  }
}

/**
 * Wraps a placeholder turned into a component in a new placeholder frame.
 * @param node - New component.
 */
export async function tryWrapSlice9PlaceholderComponentRoot(node: ComponentNode) {
  if (maybeSlice9PlaceholderLayer(node)) {
    const originalLayer = await findOriginalSlice9Layer(node);
    if (originalLayer) {
      const { name: placeholderName } = node;
      const { name: originalName } = originalLayer;
      const { width, height } = node;
      const placeholderWrapper = figma.createFrame();
      placeholderWrapper.resizeWithoutConstraints(width, height);
      placeholderWrapper.x = 0;
      placeholderWrapper.y = 0;
      placeholderWrapper.name = placeholderName;
      node.name = originalName;
      node.insertChild(0, placeholderWrapper);
      moveSlice9PlaceholderFramesToNewRoot(placeholderWrapper, node);
    }
  }
}

/**
 * Moves the corner frames of a placeholder into a new root.
 * @param newRoot - New placeholder frame.
 * @param layer - Old placeholder.
 */
function moveSlice9PlaceholderFramesToNewRoot(newRoot: FrameNode, layer: ComponentNode) {
  layer.children.forEach((child: SceneNode, index: number) => {
    if (index > 0) {
      newRoot.appendChild(child);
    }
  });
}

/**
 * Checks whether slice 9 was just turned on.
 * @param updatedSlice9 - New borders.
 * @param originalSlice9 - Previous borders.
 * @returns Whether it was turned on.
 */
export function slice9WasCreated(updatedSlice9: Vector4, originalSlice9?: Vector4) {
  return !isZeroVector(updatedSlice9) && (!originalSlice9 || isZeroVector(originalSlice9));
}

/**
 * Switches node data to manual size mode when slice 9 was just turned on.
 * @param data - Complete node data.
 * @param originalSlice9 - Previous borders.
 * @returns Node data, in manual size mode if slice 9 was turned on.
 */
export function applySlice9CreatedSizeMode<Data extends { slice9?: Vector4, size_mode?: SizeMode }>(data: Data, originalSlice9?: Vector4): Data {
  const created = !!data.slice9 && slice9WasCreated(data.slice9, originalSlice9);
  return created ? { ...data, size_mode: SLICE9_SIZE_MODE } : data;
}
