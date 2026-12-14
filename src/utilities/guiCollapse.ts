/**
 * Collapses GUI nodes on export: a child that covers its parent is merged into the parent to reduce the number of nodes.
 * Sprites (textured boxes) merge into textureless boxes when they cover them exactly.
 * Plain colored boxes (visible, no texture) merge into invisible container boxes when they cover them exactly.
 * Text merges into unscaled invisible container boxes when its displayed bounds (size × scale) fill the container within a tolerance.
 * @packageDocumentation
 */

import { isGUIBoxType, isGUIReplacedBySpine, isGUIReplacedByTemplate, isGUITextType } from "utilities/gui";
import { addVectors, copyVector, subVectors, vector4 } from "utilities/math";
import { applyRotationAndScale, calculatePivotOffset } from "utilities/transform";

/**
 * Boxes must cover their parent exactly: the merged node keeps the parent's size, so any difference would stretch the sprite.
 * The tolerance only absorbs rounding.
 */
const BOX_COVER_TOLERANCE = 0.01;

/**
 * Text may differ from its container by this many units or by this share of the container size, whichever is larger.
 * Text rendering does not depend on the container size, so the tolerance only decides how loosely a text has to fill its container to replace it.
 */
const TEXT_COVER_TOLERANCE_UNITS = 2;
const TEXT_COVER_TOLERANCE_RATIO = 0.05;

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
 * Determines whether the GUI node is not scaled relative to its parent.
 * @param node - The GUI node to check.
 * @returns True if the node has a scale of 1, otherwise false.
 */
function isUnscaled(node: GUINodeData): boolean {
  const { scale } = node;
  return scale.x === 1 && scale.y === 1;
}

/**
 * Determines whether the GUI node is neither rotated nor scaled relative to its parent.
 * @param node - The GUI node to check.
 * @returns True if the node has identity rotation and scale, otherwise false.
 */
function hasIdentityLocalTransformation(node: GUINodeData): boolean {
  return node.rotation.z === 0 && isUnscaled(node);
}

/**
 * Determines whether both nodes may take part in a collapse at all: the child is not marked "Keep as Separate Node" and neither is replaced.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @returns True if the nodes may be merged, otherwise false.
 */
function canTakePartInCollapse(parent: GUINodeData, child: GUINodeData): boolean {
  return !child.fixed && !isGUINodeReplaced(parent) && !isGUINodeReplaced(child);
}

/**
 * Calculates the size the child GUI node takes in its parent's space: its size multiplied by its own scale.
 * @param node - The GUI node, not rotated relative to its parent.
 * @returns The displayed size.
 */
function calculateDisplayedSize(node: GUINodeData): Vector4 {
  const { size, scale } = node;
  const width = Math.abs(size.x * scale.x);
  const height = Math.abs(size.y * scale.y);
  return vector4(width, height, 0, 0);
}

/**
 * Calculates how far the center of the child GUI node is from the center of the parent GUI node, in the parent's space.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node, which position is relative to the parent's pivot point.
 * @returns The offset between the centers.
 */
function calculateCenterOffset(parent: GUINodeData, child: GUINodeData): Vector4 {
  const parentPivotOffset = calculatePivotOffset(parent.pivot, parent.size);
  const childPivotOffset = calculatePivotOffset(child.pivot, child.size);
  const displayedChildPivotOffset = applyRotationAndScale(childPivotOffset, child.rotation.z, child.scale);
  const childCenter = subVectors(child.position, displayedChildPivotOffset);
  return addVectors(childCenter, parentPivotOffset);
}

/**
 * Determines whether the difference fits the tolerance on both axes.
 * @param difference - The difference to check.
 * @param tolerance - The allowed difference per axis.
 * @returns True if the difference is within the tolerance, otherwise false.
 */
function isWithinTolerance(difference: Vector4, tolerance: Vector4): boolean {
  return Math.abs(difference.x) <= tolerance.x && Math.abs(difference.y) <= tolerance.y;
}

/**
 * Determines whether the child covers the parent: same displayed size and same center, within the tolerance.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node, not rotated relative to its parent.
 * @param tolerance - The allowed difference per axis.
 * @returns True if the child covers the parent, otherwise false.
 */
function coversParent(parent: GUINodeData, child: GUINodeData, tolerance: Vector4): boolean {
  const displayedSize = calculateDisplayedSize(child);
  const sizeDifference = subVectors(displayedSize, parent.size);
  const centerOffset = calculateCenterOffset(parent, child);
  return isWithinTolerance(sizeDifference, tolerance) && isWithinTolerance(centerOffset, tolerance);
}

/**
 * Calculates how loosely a text has to fill the container to replace it.
 * @param parent - The container GUI node.
 * @returns The allowed difference per axis.
 */
function calculateTextCoverTolerance(parent: GUINodeData): Vector4 {
  const { size } = parent;
  const x = Math.max(TEXT_COVER_TOLERANCE_UNITS, size.x * TEXT_COVER_TOLERANCE_RATIO);
  const y = Math.max(TEXT_COVER_TOLERANCE_UNITS, size.y * TEXT_COVER_TOLERANCE_RATIO);
  return vector4(x, y, 0, 0);
}

/**
 * Determines whether the sprite (or other box) child can be merged into the parent box.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @returns True if the box child can be collapsed, otherwise false.
 */
function canCollapseBoxWithParent(parent: GUINodeData, child: GUINodeData): boolean {
  const tolerance = vector4(BOX_COVER_TOLERANCE, BOX_COVER_TOLERANCE, 0, 0);
  return (
    canTakePartInCollapse(parent, child) &&
    hasIdentityLocalTransformation(child) &&
    coversParent(parent, child, tolerance) &&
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
 * Determines whether the GUI node is a plain colored box: drawn, but without a texture.
 * @param node - The GUI node to check.
 * @returns True if the node is a colored box, otherwise false.
 */
function isColoredBox(node: GUINodeData): boolean {
  return isGUIBoxType(node.type) && node.visible && !node.texture;
}

/**
 * Determines whether the colored box child can be merged into the parent container.
 * Only the first child is merged, so siblings keep drawing above the colored box as before.
 * The container has full alpha, so the merged node can take the box's alpha as it is.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @param childIndex - The index of the child among the parent's children.
 * @returns True if the colored box child can be collapsed, otherwise false.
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
    coversParent(parent, child, tolerance)
  );
}

/**
 * Determines whether the text keeps the container's coordinate space intact for its siblings.
 * The merged node takes the text's scale, so a scaled text may only be merged when it has no siblings.
 * @param parent - The container GUI node.
 * @param child - The text child GUI node.
 * @returns True if the text's scale can be taken over by the container, otherwise false.
 */
function canTakeOverTextScale(parent: GUINodeData, child: GUINodeData): boolean {
  const siblingCount = (parent.children?.length ?? 1) - 1;
  return isUnscaled(child) || siblingCount === 0;
}

/**
 * Determines whether the text child can be merged into the parent container.
 * Only the first child is merged, so siblings keep drawing above the text as before.
 * The container must not be scaled itself; the text may be (font scale), in which case its displayed size is compared.
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @param childIndex - The index of the child among the parent's children.
 * @returns True if the text child can be collapsed, otherwise false.
 */
function canCollapseTextWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number): boolean {
  const isMergeableText = childIndex === 0 && isGUITextType(child.type) && child.enabled && child.rotation.z === 0;
  const isMergeableContainer = isTransparentContainer(parent) && isUnscaled(parent);
  const tolerance = calculateTextCoverTolerance(parent);
  return (
    isMergeableText &&
    isMergeableContainer &&
    canTakePartInCollapse(parent, child) &&
    canTakeOverTextScale(parent, child) &&
    coversParent(parent, child, tolerance)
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
  return (
    canCollapseBoxWithParent(parent, child) ||
    canCollapseColoredBoxWithParent(parent, child, childIndex) ||
    canCollapseTextWithParent(parent, child, childIndex)
  );
}

/**
 * Moves the grandchild GUI node from the collapsed box child's space into the parent's space.
 * The parent keeps its pivot and the collapsed box has identity rotation and scale, so only the box's position has to be applied.
 * @param collapsedChild - The box child GUI node being collapsed.
 * @param grandchild - The grandchild GUI node to move.
 * @returns The position of the grandchild relative to the parent's pivot point.
 */
function calculateCollapsedGrandchildPosition(collapsedChild: GUINodeData, grandchild: GUINodeData): Vector4 {
  const { x, y } = addVectors(collapsedChild.position, grandchild.position);
  return vector4(x, y, grandchild.position.z, grandchild.position.w);
}

/**
 * Inserts the children of the collapsed child into the parent, at the collapsed child's place.
 * Positions must already be expressed in the parent's space.
 * @param parent - The parent GUI node.
 * @param grandchildren - The children of the collapsed child.
 * @param childIndex - The index the collapsed child had.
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
  const grandchildren = child.children ?? [];
  for (const grandchild of grandchildren) {
    grandchild.position = calculateCollapsedGrandchildPosition(child, grandchild);
  }
  adoptCollapsedChildren(parent, grandchildren, childIndex);
}

/**
 * Collapses a colored box child GUI node into its invisible container: the container takes the box's look.
 * The container has full alpha, so the merged node takes the box's alpha; it inherits alpha only when both nodes did.
 * @param parent - The parent GUI node.
 * @param child - The colored box child GUI node.
 * @param childIndex - The index of the child node.
 */
function collapseColoredBoxWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  const inheritAlpha = parent.inherit_alpha && child.inherit_alpha;
  collapseBoxWithParent(parent, child, childIndex);
  parent.alpha = child.alpha;
  parent.inherit_alpha = inheritAlpha;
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
 * Calculates the scale of the merged text node: the container's scale combined with the text's own (font) scale.
 * @param parent - The container GUI node.
 * @param child - The text child GUI node.
 * @returns The scale of the merged node.
 */
function calculateCollapsedTextScale(parent: GUINodeData, child: GUINodeData): Vector4 {
  const { scale } = parent;
  const x = scale.x * child.scale.x;
  const y = scale.y * child.scale.y;
  return vector4(x, y, scale.z, scale.w);
}

/**
 * Moves the container's remaining children to the merged node's origin, which is now the text's pivot point.
 * Siblings only exist when the text is not scaled, so a plain offset is enough.
 * @param parent - The container GUI node, without the text child.
 * @param child - The text child GUI node.
 */
function shiftSiblingsToTextPivot(parent: GUINodeData, child: GUINodeData) {
  const siblings = parent.children ?? [];
  for (const sibling of siblings) {
    sibling.position = subVectors(sibling.position, child.position);
  }
}

/**
 * Collapses a text child GUI node into its invisible container: the container becomes the text node.
 * The merged node sits at the text's pivot point with the text's scale and size, so the text's own children keep their positions.
 * @param parent - The parent GUI node, without the text child.
 * @param child - The text child GUI node.
 * @param childIndex - The index of the child node.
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
 * @param parent - The parent GUI node.
 * @param child - The child GUI node.
 * @param childIndex - The index of the child node.
 */
function collapseWithParent(parent: GUINodeData, child: GUINodeData, childIndex: number) {
  if (isGUITextType(child.type)) {
    collapseTextWithParent(parent, child, childIndex);
  } else if (isColoredBox(child)) {
    collapseColoredBoxWithParent(parent, child, childIndex);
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
