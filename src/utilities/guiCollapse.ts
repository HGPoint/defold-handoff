/**
 * Collapses GUI nodes on export: a child that exactly covers its parent is merged into the parent to reduce the number of nodes.
 * Sprites (textured boxes) merge into textureless boxes; text merges into invisible container boxes.
 * @packageDocumentation
 */

import { isGUIBoxType, isGUIReplacedBySpine, isGUIReplacedByTemplate, isGUITextType } from "utilities/gui";
import { addVectors, areVectorsEqual, copyVector, flipVector, vector4 } from "utilities/math";
import { applyRotationAndScale, calculatePivotOffset } from "utilities/transform";

const ALIGNMENT_TOLERANCE = 0.01;

/**
 * The properties a collapsed text node gives to the container it is merged into.
 * The container keeps its id, parent, children, rotation, scale, anchors and export settings.
 */
const TEXT_COLLAPSE_PROPERTIES = [
  "type",
  "text",
  "font",
  "outline",
  "outline_alpha",
  "shadow",
  "shadow_alpha",
  "line_break",
  "text_leading",
  "text_tracking",
  "text_case",
  "color",
  "alpha",
  "visible",
  "inherit_alpha",
  "pivot",
  "size_mode",
  "layer",
  "material",
  "blend_mode",
  "adjust_mode",
  "exportable_layer",
  "exportable_layer_id",
  "exportable_layer_name",
] as const satisfies readonly (keyof GUINodeData)[];

/**
 * Determines whether the GUI node is replaced by a template or a Spine scene on export.
 * Such nodes keep their own identity, so they can neither absorb nor be absorbed by another node.
 * @param node - The GUI node to check.
 * @returns True if the node is replaced, otherwise false.
 */
function isGUINodeReplaced(node: GUINodeData): boolean {
  return isGUIReplacedByTemplate(node) || isGUIReplacedBySpine(node);
}

/**
 * Determines whether the GUI node is neither rotated nor scaled relative to its parent.
 * @param node - The GUI node to check.
 * @returns True if the node has identity rotation and scale, otherwise false.
 */
function hasIdentityLocalTransformation(node: GUINodeData): boolean {
  const { rotation, scale } = node;
  return rotation.z === 0 && scale.x === 1 && scale.y === 1;
}

/**
 * Determines whether the center of the child GUI node matches the center of the parent GUI node.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node, which position is relative to the parent's pivot point.
 * @returns True if the centers match, otherwise false.
 */
function isAlignedWithParent(parent: GUINodeData, child: GUINodeData): boolean {
  const parentPivotOffset = calculatePivotOffset(parent.pivot, parent.size);
  const childPivotOffset = calculatePivotOffset(child.pivot, child.size);
  const flippedChildPivotOffset = flipVector(childPivotOffset);
  const centerOffset = addVectors(child.position, parentPivotOffset, flippedChildPivotOffset);
  return Math.abs(centerOffset.x) < ALIGNMENT_TOLERANCE && Math.abs(centerOffset.y) < ALIGNMENT_TOLERANCE;
}

/**
 * Determines whether the child exactly covers the parent and both may take part in a collapse.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @returns True if the child covers the parent and can be merged into it, otherwise false.
 */
function coversParent(parent: GUINodeData, child: GUINodeData): boolean {
  return (
    !child.fixed &&
    !isGUINodeReplaced(parent) &&
    !isGUINodeReplaced(child) &&
    hasIdentityLocalTransformation(child) &&
    areVectorsEqual(parent.size, child.size) &&
    isAlignedWithParent(parent, child)
  );
}

/**
 * Determines whether the sprite (or other box) child can be merged into the parent box.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @returns True if the box child can be collapsed, otherwise false.
 */
function canCollapseBoxWithParent(parent: GUINodeData, child: GUINodeData): boolean {
  return (
    coversParent(parent, child) &&
    parent.type === child.type &&
    !parent.texture &&
    ((child.visible && !!child.texture) || !child.visible)
  );
}

/**
 * Determines whether the box draws nothing itself and does not affect its children's look:
 * no texture, invisible, no clipping and full alpha.
 * @param node - The GUI node to check.
 * @returns True if the node is a pure container, otherwise false.
 */
function isTransparentContainer(node: GUINodeData): boolean {
  const alpha = node.alpha ?? 1;
  return (
    isGUIBoxType(node.type) &&
    !node.texture &&
    !node.visible &&
    node.clipping_mode === "CLIPPING_MODE_NONE" &&
    alpha === 1
  );
}

/**
 * Determines whether the text child can be merged into the parent container.
 * Only the first child is merged, so siblings keep drawing above the text as before.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @param childIndex - The index of the child among the parent's children.
 * @returns True if the text child can be collapsed, otherwise false.
 */
function canCollapseTextWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number): boolean {
  return (
    childIndex === 0 &&
    isGUITextType(child.type) &&
    child.enabled &&
    isTransparentContainer(parent) &&
    coversParent(parent, child)
  );
}

/**
 * Determines whether the child node can be collapsed into the parent node.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @param childIndex - The index of the child among the parent's children.
 * @returns True if the child node can be collapsed into the parent, otherwise false.
 */
export function canCollapseWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number): boolean {
  return canCollapseBoxWithParent(parent, child) || canCollapseTextWithParent(parent, child, childIndex);
}

/**
 * Moves the grandchild GUI node from the collapsed child's space into the parent's space.
 * As the collapsed child has identity rotation and scale, only its position has to be applied.
 * @param collapsedChild - The child GUI node being collapsed.
 * @param grandchild - The grandchild GUI node to move.
 * @returns The position of the grandchild relative to the parent's pivot point.
 */
function calculateCollapsedGrandchildPosition(collapsedChild: GUINodeData, grandchild: GUINodeData): Vector4 {
  const { x, y } = addVectors(collapsedChild.position, grandchild.position);
  return vector4(x, y, grandchild.position.z, grandchild.position.w);
}

/**
 * Moves the children of the collapsed child into the parent, at the collapsed child's place.
 * @param parent - The parent GUI node.
 * @param child - The collapsed child GUI node.
 * @param childIndex - The index the collapsed child had.
 */
function adoptCollapsedChildren(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  if (child.children) {
    if (!parent.children) {
      parent.children = [];
    }
    for (let index = 0; index < child.children.length; index++) {
      const grandchild = child.children[index];
      grandchild.position = calculateCollapsedGrandchildPosition(child, grandchild);
      grandchild.parent = parent.id;
      parent.children.splice(childIndex + index, 0, grandchild);
    }
  }
}

/**
 * Collapses a box child GUI node (usually a sprite) into the parent GUI node.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @param childIndex - The index of the child node.
 */
function collapseBoxWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  parent.texture = child.texture;
  parent.visible = parent.texture ? true : child.visible;
  parent.texture_size = child.texture_size && copyVector(child.texture_size);
  parent.color = child.color;
  parent.size_mode = child.size_mode;
  parent.slice9 = copyVector(child.slice9);
  parent.material = child.material;
  parent.adjust_mode = child.adjust_mode;
  parent.blend_mode = child.blend_mode;
  parent.exportable_layer = child.exportable_layer;
  parent.exportable_layer_id = child.exportable_layer_id;
  parent.exportable_layer_name = child.exportable_layer_name;
  adoptCollapsedChildren(parent, child, childIndex);
}

/**
 * Calculates the position of the merged text node: the text's pivot point, expressed in the parent's parent space.
 * The merged node takes the text's pivot (it drives the text alignment), so its position moves to that pivot.
 * @param parent - The parent GUI node.
 * @param child - The text child GUI node, which position is relative to the parent's pivot point.
 * @returns The position of the merged node.
 */
export function calculateCollapsedTextPosition(parent: GUINodeData, child: GUINodeData): Vector4 {
  const { position, rotation: { z: rotation }, scale } = parent;
  const childOffset = applyRotationAndScale(child.position, rotation, scale);
  const { x, y } = addVectors(position, childOffset);
  return vector4(x, y, position.z, position.w);
}

/**
 * Picks the properties the text child gives to the container it is merged into.
 * @param child - The text child GUI node.
 * @returns The text properties.
 */
function pickTextCollapseProperties(child: GUINodeData): Partial<GUINodeData> {
  const entries = TEXT_COLLAPSE_PROPERTIES.map(key => [ key, child[key] ]);
  return Object.fromEntries(entries);
}

/**
 * Collapses a text child GUI node into its invisible container: the container becomes the text node.
 * @param parent - The parent GUI node.
 * @param child - The text child GUI node.
 * @param childIndex - The index of the child node.
 */
function collapseTextWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  const position = calculateCollapsedTextPosition(parent, child);
  const textProperties = pickTextCollapseProperties(child);
  Object.assign(parent, textProperties);
  parent.position = position;
  parent.texture = undefined;
  parent.texture_size = undefined;
  parent.slice9 = vector4(0);
  adoptCollapsedChildren(parent, child, childIndex);
}

/**
 * Collapses a child GUI node into the parent GUI node.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @param childIndex - The index of the child node.
 */
function collapseWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  if (isGUITextType(child.type)) {
    collapseTextWithParent(parent, child, childIndex);
  } else {
    collapseBoxWithParent(parent, child, childIndex);
  }
}

/**
 * Recursively collapses GUI node by merging collapsible child nodes into their parent nodes.
 * @param node - The GUI node to collapse.
 * @returns The collapsed GUI node.
 */
function collapseGUINode(node: GUINodeData) {
  if (node.children && node.children.length) {
    node.children = node.children.map(collapseGUINode);
    let collapsed = false;
    let index = 0;
    while (!collapsed && index < node.children.length) {
      const child = node.children[index];
      if (canCollapseWithParent(node, child, index)) {
        node.children.splice(index, 1);
        collapseWithParent(node, child, index);
        collapsed = true;
      }
      index += 1;
    }
  }
  return node;
}

/**
 * Recursively collapses GUI nodes by merging collapsible child nodes into their parent nodes.
 * @param nodes - The GUI nodes to collapse.
 * @returns The collapsed GUI nodes.
 */
export function collapseGUINodes(nodes: GUINodeData[]): GUINodeData[] {
  return nodes.map(collapseGUINode);
}
