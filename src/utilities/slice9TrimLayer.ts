/**
 * Slice 9 Trim tool actions on layers.
 * @packageDocumentation
 */

import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isFigmaSceneNode, isLayerData, resolveFigmaNodeId, setPluginData } from "utilities/figma";
import { vector4 } from "utilities/math";

/**
 * Scale layers are rendered at for trimming.
 */
const TRIM_RENDER_SCALE = 2;

/**
 * Gap between an original and its trimmed copy.
 */
const TRIMMED_COPY_GAP = 20;

/**
 * Name suffix of trimmed copies.
 */
const TRIMMED_COPY_SUFFIX = "_9s";

/**
 * Picks the layer the Slice 9 Trim tool works on.
 * @param selection - Selection data.
 * @returns Layer to trim, or undefined when nothing suitable is selected.
 */
export function resolveSlice9TrimTarget(selection: SelectionData): SceneNode | undefined {
  const [ guiNode ] = selection.gui;
  const [ gameObject ] = selection.gameObjects;
  const [ layer ] = selection.layers;
  return guiNode ?? gameObject ?? layer;
}

/**
 * Reads a layer's current slice 9 borders as a starting point.
 * @param layer - Layer.
 * @returns Borders in layer units.
 */
function readExistingSlice9(layer: SceneNode): Vector4 {
  const trimData = isLayerData(layer) ? getPluginData(layer, "defoldSlice9Trim") : null;
  const guiNodeData = isLayerData(layer) ? getPluginData(layer, "defoldGUINode") : null;
  const gameObjectData = isLayerData(layer) ? getPluginData(layer, "defoldGameObject") : null;
  return trimData?.borders ?? guiNodeData?.slice9 ?? gameObjectData?.slice9 ?? vector4(0);
}

/**
 * Renders a layer for the Slice 9 Trim tool.
 * @param layer - Layer.
 * @returns Image, scale, size and current borders.
 */
export async function extractSlice9TrimSource(layer: SceneNode): Promise<Slice9TrimSourceData> {
  const { visible } = layer;
  layer.visible = true;
  const image = await layer.exportAsync({ format: "PNG", constraint: { type: "SCALE", value: TRIM_RENDER_SCALE } });
  layer.visible = visible;
  const borders = readExistingSlice9(layer);
  const size = vector4(layer.width, layer.height, 0, 0);
  const layerId = resolveFigmaNodeId(layer);
  return { layerId, layerName: layer.name, image, scale: TRIM_RENDER_SCALE, size, borders };
}

/**
 * Checks whether a node is a layer on a page.
 * @param node - Node to check.
 * @returns Whether the node is a scene layer.
 */
function isSceneLayer(node: BaseNode): node is SceneNode {
  return node.type !== "DOCUMENT" && node.type !== "PAGE";
}

/**
 * Gets where a trimmed copy goes: beside the original, outside instances and sets.
 * @param layer - Original layer.
 * @returns Container for the copy.
 */
function resolveTrimmedCopyContainer(layer: SceneNode): BaseNode & ChildrenMixin {
  const { parent } = layer;
  const canHoldCopy = !!parent && "appendChild" in parent && !(isFigmaSceneNode(parent) && (isFigmaComponentInstance(parent) || parent.type === "COMPONENT_SET"));
  return canHoldCopy ? parent : figma.currentPage;
}

/**
 * Creates a trimmed image copy beside the original and records its borders.
 * @param result - Trim result.
 * @returns Trimmed copy, or null if the original layer no longer exists.
 */
export async function createSlice9TrimmedCopy(result: Slice9TrimResultData): Promise<WithNull<RectangleNode>> {
  const original = await figma.getNodeByIdAsync(result.layerId);
  let copy: WithNull<RectangleNode> = null;
  if (original && isSceneLayer(original)) {
    const image = figma.createImage(result.image);
    copy = figma.createRectangle();
    copy.name = `${original.name}${TRIMMED_COPY_SUFFIX}`;
    copy.resize(result.size.x, result.size.y);
    copy.fills = [ { type: "IMAGE", scaleMode: "FILL", imageHash: image.hash } ];
    const container = resolveTrimmedCopyContainer(original);
    container.appendChild(copy);
    if ("layoutMode" in container && container.layoutMode !== "NONE") {
      copy.layoutPositioning = "ABSOLUTE";
    }
    const isBeside = container === original.parent;
    copy.x = isBeside ? original.x + original.width + TRIMMED_COPY_GAP : original.absoluteTransform[0][2] + original.width + TRIMMED_COPY_GAP;
    copy.y = isBeside ? original.y : original.absoluteTransform[1][2];
    setPluginData(copy, { defoldSlice9Trim: { borders: result.borders } });
  }
  return copy;
}

/**
 * Reads the trim borders of a sprite instance's sprite.
 * @param layer - GUI node or game object layer.
 * @returns Borders, or null if the sprite was not trimmed.
 */
export async function readTrimmedSlice9(layer: SceneNode): Promise<WithNull<Vector4>> {
  let borders: WithNull<Vector4> = null;
  if (isFigmaComponentInstance(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    const trimData = mainComponent ? getPluginData(mainComponent, "defoldSlice9Trim") : null;
    borders = trimData?.borders ?? null;
  }
  return borders;
}
