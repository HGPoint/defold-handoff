/**
 * Collapses GUI nodes on export by merging children that cover their parent into it.
 * @packageDocumentation
 */

import { isGUIBoxType, isGUIReplacedBySpine, isGUIReplacedByTemplate, isGUITextType } from "utilities/gui";
import { addVectors, copyVector, subVectors, vector4 } from "utilities/math";
import { applyRotationAndScale, calculatePivotOffset } from "utilities/transform";

/**
 * Size tolerance for merging boxes; boxes must match exactly.
 */
const BOX_COVER_TOLERANCE = 0.01;

/**
 * Size tolerance in units for merging text.
 */
const TEXT_COVER_TOLERANCE_UNITS = 2;

/**
 * Size tolerance as a share of the container for merging text.
 */
const TEXT_COVER_TOLERANCE_RATIO = 0.05;

/**
 * The properties a collapsed text node gives to the container it is merged into.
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
  "visible",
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
 * Checks whether the GUI node is replaced by a template or a Spine scene on export.
 * @param node - GUI node to check.
 * @returns Whether the node is replaced.
 */
function isGUINodeReplaced(node: GUINodeData): boolean {
  return isGUIReplacedByTemplate(node) || isGUIReplacedBySpine(node);
}

/**
 * Checks whether the GUI node is not scaled relative to its parent.
 * @param node - GUI node to check.
 * @returns Whether the node has a scale of 1.
 */
function isUnscaled(node: GUINodeData): boolean {
  const { scale } = node;
  return scale.x === 1 && scale.y === 1;
}

/**
 * Checks whether the GUI node is neither rotated nor scaled relative to its parent.
 * @param node - GUI node to check.
 * @returns Whether the node has identity rotation and scale.
 */
function hasIdentityLocalTransformation(node: GUINodeData): boolean {
  return node.rotation.z === 0 && isUnscaled(node);
}

/**
 * Checks whether two nodes may be merged at all.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @returns Whether the nodes may be merged.
 */
function canTakePartInCollapse(parent: GUINodeData, child: GUINodeData): boolean {
  return !child.fixed && !isGUINodeReplaced(parent) && !isGUINodeReplaced(child);
}

/**
 * Checks whether a node passes its parent's alpha on unchanged, so dropping it keeps the look.
 * @param node - GUI node to check.
 * @returns Whether the node is fully opaque and inherits alpha.
 */
function keepsParentAlpha(node: GUINodeData): boolean {
  const alpha = node.alpha ?? 1;
  const inheritAlpha = node.inherit_alpha ?? true;
  return alpha === 1 && inheritAlpha;
}

/**
 * Calculates a node's size times its scale.
 * @param node - GUI node, not rotated relative to its parent.
 * @returns Displayed size.
 */
function calculateDisplayedSize(node: GUINodeData): Vector4 {
  const { size, scale } = node;
  const width = Math.abs(size.x * scale.x);
  const height = Math.abs(size.y * scale.y);
  return vector4(width, height, 0, 0);
}

/**
 * Calculates the offset between a child's and its parent's centers.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @returns Offset between the centers.
 */
function calculateCenterOffset(parent: GUINodeData, child: GUINodeData): Vector4 {
  const parentPivotOffset = calculatePivotOffset(parent.pivot, parent.size);
  const childPivotOffset = calculatePivotOffset(child.pivot, child.size);
  const displayedChildPivotOffset = applyRotationAndScale(childPivotOffset, child.rotation.z, child.scale);
  const childCenter = subVectors(child.position, displayedChildPivotOffset);
  return addVectors(childCenter, parentPivotOffset);
}

/**
 * Checks whether the difference fits the tolerance on both axes.
 * @param difference - Difference to check.
 * @param tolerance - Allowed difference per axis.
 * @returns Whether the difference is within the tolerance.
 */
function isWithinTolerance(difference: Vector4, tolerance: Vector4): boolean {
  return Math.abs(difference.x) <= tolerance.x && Math.abs(difference.y) <= tolerance.y;
}

/**
 * Checks whether a child matches its parent's size and center within a tolerance.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node, not rotated relative to its parent.
 * @param tolerance - Allowed difference per axis.
 * @returns Whether the child covers the parent.
 */
function coversParent(parent: GUINodeData, child: GUINodeData, tolerance: Vector4): boolean {
  const displayedSize = calculateDisplayedSize(child);
  const sizeDifference = subVectors(displayedSize, parent.size);
  const centerOffset = calculateCenterOffset(parent, child);
  return isWithinTolerance(sizeDifference, tolerance) && isWithinTolerance(centerOffset, tolerance);
}

/**
 * Calculates how loosely a text has to fill the container to replace it.
 * @param parent - Container GUI node.
 * @returns Allowed difference per axis.
 */
function calculateTextCoverTolerance(parent: GUINodeData): Vector4 {
  const { size } = parent;
  const x = Math.max(TEXT_COVER_TOLERANCE_UNITS, size.x * TEXT_COVER_TOLERANCE_RATIO);
  const y = Math.max(TEXT_COVER_TOLERANCE_UNITS, size.y * TEXT_COVER_TOLERANCE_RATIO);
  return vector4(x, y, 0, 0);
}

/**
 * Checks whether the sprite (or other box) child can be merged into the parent box.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @returns Whether the box child can be collapsed.
 */
function canCollapseBoxWithParent(parent: GUINodeData, child: GUINodeData): boolean {
  const tolerance = vector4(BOX_COVER_TOLERANCE, BOX_COVER_TOLERANCE, 0, 0);
  return (
    child.enabled &&
    canTakePartInCollapse(parent, child) &&
    hasIdentityLocalTransformation(child) &&
    keepsParentAlpha(child) &&
    coversParent(parent, child, tolerance) &&
    parent.type === child.type &&
    !parent.texture &&
    ((child.visible && !!child.texture) || !child.visible)
  );
}

/**
 * Checks whether a box draws nothing and does not affect its children.
 * @param node - GUI node to check.
 * @returns Whether the node is a pure container.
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
 * Checks whether the GUI node is a plain colored box: drawn, but without a texture.
 * @param node - GUI node to check.
 * @returns Whether the node is a colored box.
 */
function isColoredBox(node: GUINodeData): boolean {
  return isGUIBoxType(node.type) && node.visible && !node.texture;
}

/**
 * Checks whether the colored box child can be merged into the parent container.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @param childIndex - Index of the child among the parent's children.
 * @returns Whether the colored box child can be collapsed.
 */
function canCollapseColoredBoxWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number): boolean {
  const tolerance = vector4(BOX_COVER_TOLERANCE, BOX_COVER_TOLERANCE, 0, 0);
  return (
    childIndex === 0 &&
    child.enabled &&
    isColoredBox(child) &&
    isTransparentContainer(parent) &&
    canTakePartInCollapse(parent, child) &&
    hasIdentityLocalTransformation(child) &&
    keepsParentAlpha(child) &&
    coversParent(parent, child, tolerance)
  );
}

/**
 * Checks whether the text keeps the container's coordinate space intact for its siblings.
 * @param parent - Container GUI node.
 * @param child - Text child GUI node.
 * @returns Whether the text's scale can be taken over by the container.
 */
function canTakeOverTextScale(parent: GUINodeData, child: GUINodeData): boolean {
  const siblingCount = (parent.children?.length ?? 1) - 1;
  return isUnscaled(child) || siblingCount === 0;
}

/**
 * Checks whether the text child can be merged into the parent container.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @param childIndex - Index of the child among the parent's children.
 * @returns Whether the text child can be collapsed.
 */
function canCollapseTextWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number): boolean {
  const isMergeableText = childIndex === 0 && isGUITextType(child.type) && child.enabled && child.rotation.z === 0;
  const isMergeableContainer = isTransparentContainer(parent) && isUnscaled(parent);
  const tolerance = calculateTextCoverTolerance(parent);
  return (
    isMergeableText &&
    isMergeableContainer &&
    canTakePartInCollapse(parent, child) &&
    keepsParentAlpha(child) &&
    canTakeOverTextScale(parent, child) &&
    coversParent(parent, child, tolerance)
  );
}

/**
 * Checks whether the child node can be collapsed into the parent node.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @param childIndex - Index of the child among the parent's children.
 * @returns Whether the child node can be collapsed into the parent.
 */
export function canCollapseWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number): boolean {
  return (
    canCollapseBoxWithParent(parent, child) ||
    canCollapseColoredBoxWithParent(parent, child, childIndex) ||
    canCollapseTextWithParent(parent, child, childIndex)
  );
}

/**
 * Moves a grandchild into the parent's space.
 * @param collapsedChild - Collapsed child.
 * @param grandchild - Grandchild to move.
 * @returns New position.
 */
function calculateCollapsedGrandchildPosition(collapsedChild: GUINodeData, grandchild: GUINodeData): Vector4 {
  const { x, y } = addVectors(collapsedChild.position, grandchild.position);
  return vector4(x, y, grandchild.position.z, grandchild.position.w);
}

/**
 * Moves a collapsed child's children into the parent at its place.
 * @param parent - Parent GUI node.
 * @param grandchildren - Children of the collapsed child.
 * @param childIndex - Index the collapsed child had.
 */
function adoptCollapsedChildren(parent: GUINodeData, grandchildren: GUINodeData[], childIndex: number) {
  if (grandchildren.length) {
    if (!parent.children) {
      parent.children = [];
    }
    for (let index = 0; index < grandchildren.length; index++) {
      const grandchild = grandchildren[index];
      grandchild.parent = parent.id;
      parent.children.splice(childIndex + index, 0, grandchild);
    }
  }
}

/**
 * Gives a box child's look to the parent. The parent's own fill goes, so its fill's alpha goes too.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 */
function takeOverBoxVisuals(parent: GUINodeData, child: GUINodeData) {
  parent.alpha = parent.layer_opacity ?? parent.alpha;
  parent.fill_alpha = child.fill_alpha;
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
}

/**
 * Collapses a box child GUI node (usually a sprite) into the parent GUI node. A child that draws nothing leaves the parent's look alone.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @param childIndex - Index of the child node.
 */
function collapseBoxWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  if (child.visible || !parent.visible) {
    takeOverBoxVisuals(parent, child);
  }
  const grandchildren = child.children ?? [];
  for (const grandchild of grandchildren) {
    grandchild.position = calculateCollapsedGrandchildPosition(child, grandchild);
  }
  adoptCollapsedChildren(parent, grandchildren, childIndex);
}

/**
 * Calculates the position of a text merged into its container.
 * @param parent - Parent GUI node.
 * @param child - Text child.
 * @returns Position of the merged node.
 */
export function calculateCollapsedTextPosition(parent: GUINodeData, child: GUINodeData): Vector4 {
  const { position, rotation: { z: rotation }, scale } = parent;
  const childOffset = applyRotationAndScale(child.position, rotation, scale);
  const { x, y } = addVectors(position, childOffset);
  return vector4(x, y, position.z, position.w);
}

/**
 * Picks the properties the text child gives to the container it is merged into.
 * @param child - Text child GUI node.
 * @returns Text properties.
 */
function pickTextCollapseProperties(child: GUINodeData): Partial<GUINodeData> {
  const entries = TEXT_COLLAPSE_PROPERTIES.map(key => [ key, child[key] ]);
  return Object.fromEntries(entries);
}

/**
 * Calculates the scale of a text merged into its container.
 * @param parent - Container GUI node.
 * @param child - Text child GUI node.
 * @returns Scale of the merged node.
 */
function calculateCollapsedTextScale(parent: GUINodeData, child: GUINodeData): Vector4 {
  const { scale } = parent;
  const x = scale.x * child.scale.x;
  const y = scale.y * child.scale.y;
  return vector4(x, y, scale.z, scale.w);
}

/**
 * Moves the container's other children to the merged text's pivot.
 * @param parent - Container GUI node, without the text child.
 * @param child - Text child GUI node.
 */
function shiftSiblingsToTextPivot(parent: GUINodeData, child: GUINodeData) {
  const siblings = parent.children ?? [];
  for (const sibling of siblings) {
    sibling.position = subVectors(sibling.position, child.position);
  }
}

/**
 * Merges a text into its invisible container.
 * @param parent - Parent GUI node, without the text child.
 * @param child - Text child GUI node.
 * @param childIndex - Index of the child node.
 */
function collapseTextWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  const position = calculateCollapsedTextPosition(parent, child);
  const scale = calculateCollapsedTextScale(parent, child);
  const textProperties = pickTextCollapseProperties(child);
  shiftSiblingsToTextPivot(parent, child);
  Object.assign(parent, textProperties);
  parent.position = position;
  parent.scale = scale;
  parent.size = copyVector(child.size);
  parent.texture = undefined;
  parent.texture_size = undefined;
  parent.slice9 = vector4(0);
  const grandchildren = child.children ?? [];
  adoptCollapsedChildren(parent, grandchildren, childIndex);
}

/**
 * Collapses a child GUI node into the parent GUI node.
 * @param parent - Parent GUI node.
 * @param child - Child GUI node.
 * @param childIndex - Index of the child node.
 */
function collapseWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  if (isGUITextType(child.type)) {
    collapseTextWithParent(parent, child, childIndex);
  } else {
    collapseBoxWithParent(parent, child, childIndex);
  }
}

/**
 * Merges collapsible children into a node, recursively.
 * @param node - GUI node to collapse.
 * @returns Collapsed GUI node.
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
 * Merges collapsible children into their parents, recursively.
 * @param nodes - GUI nodes to collapse.
 * @returns Collapsed GUI nodes.
 */
export function collapseGUINodes(nodes: GUINodeData[]): GUINodeData[] {
  return nodes.map(collapseGUINode);
}
