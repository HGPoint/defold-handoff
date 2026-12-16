/**
 * Renders layers for the Slice 9 Trim tool and creates the trimmed copies it produces.
 * @packageDocumentation
 */

import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isFigmaSceneNode, isLayerData, resolveFigmaNodeId, setPluginData } from "utilities/figma";
import { vector4 } from "utilities/math";

const TRIM_RENDER_SCALE = 2;
const TRIMMED_COPY_GAP = 20;
const TRIMMED_COPY_SUFFIX = "_9s";

/**
 * Picks the layer the Slice 9 Trim tool works on: the selected GUI node or game object (a sprite instance rather than its Slice 9 helper), otherwise the selected layer.
 * @param selection - The selection data.
 * @returns The layer to trim, or undefined when nothing suitable is selected.
 */
export function resolveSlice9TrimTarget(selection: SelectionData): SceneNode | undefined {
  const [ guiNode ] = selection.gui;
  const [ gameObject ] = selection.gameObjects;
  const [ layer ] = selection.layers;
  return guiNode ?? gameObject ?? layer;
}

/**
 * Reads the Slice 9 borders the layer already has, as a starting point: the borders it was trimmed with,
 * its GUI node or game object Slice 9, otherwise none.
 * @param layer - The layer.
 * @returns The borders in layer units.
 */
function readExistingSlice9(layer: SceneNode): Vector4 {
  const trimData = isLayerData(layer) ? getPluginData(layer, "defoldSlice9Trim") : null;
  const guiNodeData = isLayerData(layer) ? getPluginData(layer, "defoldGUINode") : null;
  const gameObjectData = isLayerData(layer) ? getPluginData(layer, "defoldGameObject") : null;
  return trimData?.borders ?? guiNodeData?.slice9 ?? gameObjectData?.slice9 ?? vector4(0);
}

/**
 * Renders the layer for trimming (shown for the moment if it is hidden).
 * @param layer - The layer.
 * @returns The trim source: the rendered image, its scale, the layer's size and its existing Slice 9 borders.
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
 * Determines whether the node is a layer on a page, of any type (rectangles, vectors and groups included), rather than the document or a page.
 * @param node - The node to check.
 * @returns True if the node is a scene layer, otherwise false.
 */
function isSceneLayer(node: BaseNode): node is SceneNode {
  return node.type !== "DOCUMENT" && node.type !== "PAGE";
}

/**
 * Resolves where the trimmed copy goes: beside the original in the same container, unless that container is an instance or a component set.
 * @param layer - The original layer.
 * @returns The container for the copy.
 */
function resolveTrimmedCopyContainer(layer: SceneNode): BaseNode & ChildrenMixin {
  const { parent } = layer;
  const canHoldCopy = !!parent && "appendChild" in parent && !(isFigmaSceneNode(parent) && (isFigmaComponentInstance(parent) || parent.type === "COMPONENT_SET"));
  return canHoldCopy ? parent : figma.currentPage;
}

/**
 * Creates the trimmed copy as an image rectangle next to the original, remembering the borders it was cut with.
 * @param result - The trimmed image, its scale, size and borders from the Slice 9 Trim tool.
 * @returns The trimmed copy, or null if the original layer no longer exists.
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
 * Reads the borders a sprite instance's sprite was trimmed with, to offer them as its Slice 9.
 * @param layer - The GUI node or game object layer.
 * @returns The trimmed borders, or null when the layer is not an instance of a trimmed sprite.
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
