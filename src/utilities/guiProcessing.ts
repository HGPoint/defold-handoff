/**
 * Pre- and post-processes GUI data around export.
 * @packageDocumentation
 */

import config from "config/config.json";
import { SPINE_GUI_NODE_CUSTOM_TYPE } from "config/constants";
import { isGUIBoxType, isGUIReplacedBySpine, isGUIReplacedByTemplate } from "utilities/gui";
import { separateTransparentFills } from "utilities/guiBackground";
import { collapseGUINodes } from "utilities/guiCollapse";
import { inferGUINode } from "utilities/inference";
import { addVectors, flipVector, vector4 } from "utilities/math";
import { applyRotationAndScale, calculatePivotOffset, createIdentityTransform } from "utilities/transform";
import { calculateSpineBoneToRootTransforms, transformSpineImageAttachment, transformSpineMeshVertices } from "utilities/spineTransform";
import { tryRestoreSlice9LayerData } from "utilities/slice9";
import { scaleGUINodes } from "utilities/targetScale";
import { resolveDefaultRootSpineBone } from "utilities/spine";
import { ensureSingleSpineRootBone } from "utilities/spineRootBone";
import { resolveUniqueId } from "utilities/uniqueId";

/**
 * Prepares the GUI node layer before export.
 * @param data - GUI export pipeline data.
 * @returns GUI export pipeline data.
 */
export async function preprocessGUIData(data: GUIExportPipelineData): Promise<GUIExportPipelineData> {
  const { layer } = data;
  await inferGUINode(layer);
  await tryRestoreSlice9LayerData(layer, "defoldGUINode");
  return data;
}

/**
 * Postprocesses the GUI data after export.
 * @param gui - GUI data to postprocess.
 * @returns Postprocessed GUI data.
 */
export async function postprocessGUIData(gui: GUIData): Promise<GUIData> {
  const { nodes } = gui;
  const collapsedNodes = collapseGUINodes(nodes);
  sanitizeGUINodeIDs(collapsedNodes);
  const separatedNodes = separateTransparentFills(collapsedNodes);
  adjustGUINodeTypes(separatedNodes);
  const flatNodes = flattenGUINodes(separatedNodes);
  const impliedNodes = tryGenerateImpliedNodes(flatNodes);
  const exportedNodes = [...flatNodes, ...impliedNodes ];
  gui.nodes = scaleGUINodes(exportedNodes, gui.targetScaleRatio);
  return gui;
}

/**
 * Generates wrapper nodes for nodes that need them.
 * @param nodes - GUI nodes.
 * @returns Wrapper nodes.
 */
function tryGenerateImpliedNodes(nodes: GUINodeData[]) {
  const impliedNodes = nodes.reduce<GUINodeData[]>(tryGenerateImpliedNode, []);
  return impliedNodes;
}

/**
 * Adds a wrapper node if the node needs one.
 * @param impliedNodes - Wrapper nodes so far.
 * @param node - GUI node.
 * @returns Wrapper nodes.
 */
function tryGenerateImpliedNode(impliedNodes: GUINodeData[], node: GUINodeData) {
  if (shouldGenerateWrapperNode(node)) {
    const wrapperNode = generateWrapperNode(node);
    impliedNodes.push(wrapperNode);
  }
  return impliedNodes;
}

/**
 * Checks whether a node needs a wrapper.
 * @param node - GUI node.
 * @returns Whether it needs a wrapper.
 */
function shouldGenerateWrapperNode(node: GUINodeData) {
  return node.wrapper;
}

/**
 * Creates a wrapper node around a node.
 * @param node - GUI node.
 * @returns Wrapper node.
 */
function generateWrapperNode(node: GUINodeData) {
  const wrapperID = `${node.id}_wrapper`;
  const wrapperSize = resolveWrapperSize(node);
  const { wrapperPosition, nodePosition } = calculateWrapperPlacement(node, wrapperSize);
  const wrapperNode: GUINodeData = {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    id: wrapperID,
    type: "TYPE_BOX",
    parent: node.parent,
    size: wrapperSize,
    position: wrapperPosition,
    rotation: node.rotation,
    scale: node.scale,
    pivot: node.pivot,
    size_mode: "SIZE_MODE_MANUAL",
    visible: false,
  };
  node.parent = wrapperID;
  node.position = nodePosition;
  node.rotation = vector4(0);
  node.scale = vector4(1);
  node.pivot = "PIVOT_CENTER";
  return wrapperNode;
}

/**
 * Calculates the offset of a node's center from its wrapper's center.
 * @param padding - Wrapper padding (left, top, right, bottom).
 * @returns Shift of the node's center.
 */
function calculateWrapperNodeShift(padding: Vector4) {
  const { x: left, y: top, z: right, w: bottom } = padding;
  const shiftX = (left - right) / 2;
  const shiftY = (bottom - top) / 2;
  return vector4(shiftX, shiftY, 0, 0);
}

/**
 * Positions a wrapper and its node so the node stays in place.
 * @param node - GUI node to wrap.
 * @param wrapperSize - Size of the wrapper node.
 * @returns Position of the wrapper node and the new position of the wrapped node.
 */
function calculateWrapperPlacement(node: GUINodeData, wrapperSize: Vector4) {
  const { position, rotation: { z: rotation }, scale, pivot, size, wrapper_padding: padding } = node;
  const nodeShift = calculateWrapperNodeShift(padding);
  const nodePivotOffset = applyRotationAndScale(calculatePivotOffset(pivot, size), rotation, scale);
  const nodeCenter = addVectors(position, flipVector(nodePivotOffset));
  const wrapperCenter = addVectors(nodeCenter, flipVector(applyRotationAndScale(nodeShift, rotation, scale)));
  const wrapperPivotOffset = calculatePivotOffset(pivot, wrapperSize);
  const wrapperPivot = addVectors(wrapperCenter, applyRotationAndScale(wrapperPivotOffset, rotation, scale));
  const wrapperPosition = vector4(wrapperPivot.x, wrapperPivot.y, position.z, 0);
  const nodePosition = addVectors(nodeShift, flipVector(wrapperPivotOffset));
  return { wrapperPosition, nodePosition };
}

/**
 * Calculates a wrapper's size from the node and padding.
 * @param node - GUI node.
 * @returns Wrapper size.
 */
function resolveWrapperSize(node: GUINodeData) {
  const { size, wrapper_padding: padding } = node;
  const width = size.x + padding.x + padding.z;
  const height = size.y + padding.y + padding.w;
  return vector4(width, height, 0, 0);
}

/**
 * Makes GUI node ids unique.
 * @param nodes - GUI nodes.
 */
function sanitizeGUINodeIDs(nodes: GUINodeData[]) {
  const usedIds = new Set<string>();
  nodes.forEach((node) => { sanitizeGUINodeID(node, "", usedIds); });
}

/**
 * Renames a GUI node if its id is taken and updates its parent.
 * @param node - GUI node.
 * @param newParentID - New parent id.
 * @param usedIds - Ids taken so far.
 */
function sanitizeGUINodeID(node: GUINodeData, newParentID: string, usedIds: Set<string>) {
  if (newParentID) {
    node.parent = newParentID;
  }
  node.id = resolveUniqueId(node.id, usedIds);
  usedIds.add(node.id);
  const parentForChildren = node.id;
  if (node.children && node.children.length) {
    node.children.forEach((child) => sanitizeGUINodeID(child, parentForChildren, usedIds));
  }
}

/**
 * Sets template and Spine node types.
 * @param nodes - GUI nodes.
 */
function adjustGUINodeTypes(nodes: GUINodeData[]) {
  nodes.forEach(adjustGUINodeType);
}

/**
 * Sets a node's type if it is replaced by a template or Spine scene.
 * @param node - GUI node.
 */
function adjustGUINodeType(node: GUINodeData) {
  if (isGUIBoxType(node.type)) {
    if (isGUIReplacedByTemplate(node)) {
      node.type = "TYPE_TEMPLATE";
    } else if (isGUIReplacedBySpine(node)) {
      node.type = "TYPE_CUSTOM";
      node.custom_type = SPINE_GUI_NODE_CUSTOM_TYPE;
    }
  }
  if (node.children) {
    node.children.forEach(adjustGUINodeType);
  }
}

/**
 * Flattens the GUI nodes data.
 * @param nodes - GUI nodes data.
 * @returns Flattened GUI nodes data.
 */
function flattenGUINodes(nodes: GUINodeData[]): GUINodeData[] {
  const processedNodes = [];
  for (const node of nodes) {
    processedNodes.push(node);
    if (node.children && node.children.length > 0) {
      processedNodes.push(...flattenGUINodes(node.children));
    }
  }
  return processedNodes;
}

/**
 * Removes unused bones from Spine data and gives the skeleton a single root bone.
 * @param spine - Spine data.
 * @returns Spine data.
 */
export async function postProcessGUISpineData(spine: SpineData): Promise<SpineData> {
  removeEmptyBones(spine);
  const bones = ensureSingleSpineRootBone(spine.bones);
  return { ...spine, bones };
}

/**
 * Removes bones with no slots or children.
 * @param spine - Spine data.
 */
function removeEmptyBones(spine: SpineData) {
  const { bones, slots } = spine;
  const slotBones = slots.map(slot => slot.bone);
  const unusedBoneIndices = bones.reduce((indices, bone, index) => {
    if (!slotBones.includes(bone.name) && bones.every(spineBone => spineBone.parent != bone.name)) {
      indices.push(index);
    }
    return indices;
  }, [] as number[]);
  const sanitizedBones = bones.filter((bone, index) => !unusedBoneIndices.includes(index));
  spine.bones = sanitizedBones;
}

/**
 * Moves every attachment onto the root bone.
 * @param spine - Spine data.
 * @returns Spine data with one bone.
 */
export async function postProcessGUISpineAttachmentsData(spine: SpineData): Promise<SpineData> {
  const { bones, slots, skins } = spine;
  const rootBone = findRootSpineBone(bones);
  const [ root ] = rootBone;
  const boneToRootTransforms = calculateSpineBoneToRootTransforms(bones, root);
  moveAttachmentsToRoot(skins, slots, rootBone, boneToRootTransforms);
  return { ...spine, bones: rootBone };
}

/**
 * Finds the root bone, or creates one.
 * @param bones - Bones.
 * @returns Root bone.
 */
function findRootSpineBone(bones: SpineBoneData[]) {
  const rootBone = bones.find(rootBoneFilter);
  if (!rootBone) {
    const bone = resolveDefaultRootSpineBone();
    return [bone];
  }
  return [rootBone];
}

/**
 * Checks whether a bone has no parent.
 * @param bone - Bone.
 * @returns Whether it is a root.
 */
function rootBoneFilter(bone: SpineBoneData) {
  return !bone.parent;
}

/**
 * Re-attaches every slot to the root bone, keeping where each attachment is drawn: bone rotations, scales and flips are applied, not only positions.
 * @param skins - Skins.
 * @param slots - Slots.
 * @param collapsedBones - Root bone.
 * @param boneToRootTransforms - Transforms from each bone's space into the root bone's space.
 */
function moveAttachmentsToRoot(skins: SpineSkinData[], slots: SpineSlotData[], collapsedBones: SpineBoneData[], boneToRootTransforms: Record<string, TransformMatrix>) {
  const [ rootBone ] = collapsedBones;
  const [ { attachments } ] = skins;
  slots.forEach((slot) => {
    const { bone, name, attachment: attachmentName } = slot;
    const boneTransform = boneToRootTransforms[bone] ?? createIdentityTransform();
    const attachment = attachments[name][attachmentName];
    slot.bone = rootBone.name;
    attachments[name][attachmentName] = moveAttachmentToRoot(attachment, boneTransform);
  });
}

/**
 * Re-expresses one attachment in the root bone's space.
 * @param attachment - Attachment in its bone's space.
 * @param boneTransform - Transform from its bone's space into the root bone's space.
 * @returns Attachment in the root bone's space.
 */
function moveAttachmentToRoot(attachment: SpineAttachmentData, boneTransform: TransformMatrix): SpineAttachmentData {
  if (attachment.type === "mesh") {
    const vertices = attachment.vertices ?? [];
    const rootedVertices = transformSpineMeshVertices(vertices, boneTransform);
    return { ...attachment, vertices: rootedVertices };
  }
  return transformSpineImageAttachment(attachment, boneTransform);
}

/**
 * Flattens PSD layers.
 * @param psdData - PSD data.
 * @returns PSD data.
 */
export async function postProcessGUIPSDData(psdData: PSDData): Promise<PSDData> {
  const { layers } = psdData;
  const flatLayers = flattenCenterPSDLayers(layers);
  return { ...psdData, layers: flatLayers };
}

/**
 * Flattens PSD layers; currently a pass-through.
 * @param layers - PSD layers.
 * @returns PSD layers.
 */
function flattenCenterPSDLayers(layers: PSDLayerData[]): PSDLayerData[] {
  return layers;
}
