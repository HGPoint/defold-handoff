/**
 * Moves semi-transparent fills of GUI containers into background nodes: Defold fades a node's children with it, Figma fades only the fill.
 * @packageDocumentation
 */

import config from "config/config.json";
import { isGUIBoxType, isGUIReplacedBySpine, isGUIReplacedByTemplate, isGUITemplateType } from "utilities/gui";
import { copyVector, subVectors, vector4 } from "utilities/math";
import { calculatePivotOffset } from "utilities/transform";
import { resolveUniqueId } from "utilities/uniqueId";

/**
 * Suffix of a background node's id.
 */
const BACKGROUND_ID_SUFFIX = "_background";

/**
 * Checks whether a node's alpha includes a semi-transparent fill.
 * @param node - GUI node.
 * @returns Whether the fill fades the node.
 */
function hasTransparentFill(node: GUINodeData): boolean {
  return !node.texture && (node.fill_alpha ?? 1) < 1;
}

/**
 * Checks whether a node places a template, which has the fill itself.
 * @param node - GUI node.
 * @returns Whether it is a template reference.
 */
function isTemplateReference(node: GUINodeData): boolean {
  return isGUITemplateType(node.type) || isGUIReplacedByTemplate(node);
}

/**
 * Checks whether a node clips its children.
 * @param node - GUI node.
 * @returns Whether it clips.
 */
function isClipping(node: GUINodeData): boolean {
  return node.clipping_mode === "CLIPPING_MODE_STENCIL";
}

/**
 * Checks whether a node's fill can move to a background node. Inverted clipping would cut the background out.
 * @param node - GUI node.
 * @returns Whether the node has children its fill wrongly fades.
 */
function canSeparateFill(node: GUINodeData): boolean {
  const { children = [] } = node;
  const hasFadedChildren = children.some(child => child.inherit_alpha ?? true);
  const hasInvertedClipping = isClipping(node) && node.clipping_inverted;
  return isGUIBoxType(node.type) && !isGUIReplacedBySpine(node) && hasFadedChildren && !hasInvertedClipping;
}

/**
 * Checks whether a node draws its fill.
 * @param node - GUI node with a transparent fill.
 * @returns Whether the fill is seen.
 */
function isFillDrawn(node: GUINodeData): boolean {
  const isDrawn = isClipping(node) ? node.visible && node.clipping_visible : node.visible;
  return isDrawn && (node.fill_alpha ?? 1) > 0;
}

/**
 * Creates the node that draws a container's fill, covering it exactly.
 * @param node - Container.
 * @param id - Id of the background node.
 * @returns Background node.
 */
function createBackgroundNode(node: GUINodeData, id: string): GUINodeData {
  const pivotOffset = calculatePivotOffset(node.pivot, node.size);
  const position = subVectors(vector4(0), pivotOffset);
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    id,
    type: "TYPE_BOX",
    parent: node.id,
    position,
    rotation: vector4(0),
    scale: vector4(1),
    size: copyVector(node.size),
    color: copyVector(node.color),
    alpha: node.fill_alpha ?? 1,
    inherit_alpha: true,
    layer: node.layer,
    material: node.material,
    blend_mode: node.blend_mode,
    adjust_mode: node.adjust_mode,
    pivot: "PIVOT_CENTER",
    size_mode: "SIZE_MODE_MANUAL",
    slice9: vector4(0),
    enabled: true,
    visible: true,
  } as GUINodeData;
}

/**
 * Leaves a container with its layer's opacity only and stops it drawing the fill. A clipping node stays visible: Defold ignores the clipping of invisible ones.
 * @param node - Container.
 * @param children - Children of the container.
 * @returns Container without a fill.
 */
function removeFill(node: GUINodeData, children: GUINodeData[]): GUINodeData {
  const hiddenFill = isClipping(node) ? { clipping_visible: false } : { visible: false };
  return { ...node, ...hiddenFill, alpha: node.layer_opacity ?? 1, fill_alpha: 1, children };
}

/**
 * Separates the fills of a node and its descendants where needed.
 * @param node - GUI node.
 * @param usedIds - Ids taken so far; new ids are added.
 * @returns GUI node.
 */
function separateNodeFill(node: GUINodeData, usedIds: Set<string>): GUINodeData {
  const children = node.children?.map(child => separateNodeFill(child, usedIds));
  let result: GUINodeData = { ...node, children };
  if (hasTransparentFill(node)) {
    if (isTemplateReference(node)) {
      result = { ...result, alpha: node.layer_opacity ?? 1, fill_alpha: 1 };
    } else if (canSeparateFill(node)) {
      const contents = children ?? [];
      const backgrounds: GUINodeData[] = [];
      if (isFillDrawn(node)) {
        const id = resolveUniqueId(`${node.id}${BACKGROUND_ID_SUFFIX}`, usedIds);
        const background = createBackgroundNode(node, id);
        usedIds.add(id);
        backgrounds.push(background);
      }
      result = removeFill(node, [ ...backgrounds, ...contents ]);
    }
  }
  return result;
}

/**
 * Collects the ids of nodes and their descendants.
 * @param nodes - GUI nodes.
 * @returns Ids.
 */
function collectNodeIds(nodes: readonly GUINodeData[]): string[] {
  return nodes.flatMap(node => [ node.id, ...collectNodeIds(node.children ?? []) ]);
}

/**
 * Gives containers with a semi-transparent fill a background node, so the fill no longer fades their children. Existing ids must be final.
 * @param nodes - GUI node trees.
 * @returns GUI node trees.
 */
export function separateTransparentFills(nodes: readonly GUINodeData[]): GUINodeData[] {
  const ids = collectNodeIds(nodes);
  const usedIds = new Set(ids);
  return nodes.map(node => separateNodeFill(node, usedIds));
}
