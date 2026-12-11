/**
 * Handles GUI-related data processing and transformation.
 * @packageDocumentation
 */

import config from "config/config.json";
import { isGUIBoxType, isGUIReplacedBySpine, isGUIReplacedByTemplate, SPINE_GUI_NODE_CUSTOM_TYPE } from "utilities/gui";
import { collapseGUINodes } from "utilities/guiCollapse";
import { inferGUINode } from "utilities/inference";
import { addVectors, flipVector, vector4 } from "utilities/math";
import { applyRotationAndScale, calculatePivotOffset } from "utilities/transform";
import { tryRestoreSlice9LayerData } from "utilities/slice9";
import { scaleGUINodes } from "utilities/targetScale";
import { resolveDefaultRootSpineBone } from "utilities/spine";

/**
 * Prepares the GUI node layer before export.
 * @param data - The GUI export pipeline data.
 * @returns The GUI export pipeline data.
 */
export async function preprocessGUIData(data: GUIExportPipelineData): Promise<GUIExportPipelineData> {
  const { layer } = data;
  await inferGUINode(layer);
  await tryRestoreSlice9LayerData(layer, "defoldGUINode");
  return data;
}

/**
 * Postprocesses the GUI data after export.
 * @param gui - The GUI data to postprocess.
 * @returns The postprocessed GUI data.
 */
export async function postprocessGUIData(gui: GUIData): Promise<GUIData> {
  const { nodes } = gui;
  const collapsedNodes = collapseGUINodes(nodes);
  sanitizeGUINodeIDs(collapsedNodes);
  adjustGUINodeTypes(collapsedNodes);
  const flatNodes = flattenGUINodes(collapsedNodes);
  const impliedNodes = tryGenerateImpliedNodes(flatNodes);
  const exportedNodes = [...flatNodes, ...impliedNodes ];
  gui.nodes = scaleGUINodes(exportedNodes, gui.targetScaleRatio);
  return gui;
}

function tryGenerateImpliedNodes(nodes: GUINodeData[]) {
  const impliedNodes = nodes.reduce<GUINodeData[]>(tryGenerateImpliedNode, []);
  return impliedNodes;
}

function tryGenerateImpliedNode(impliedNodes: GUINodeData[], node: GUINodeData) {
  if (shouldGenerateWrapperNode(node)) {
    const wrapperNode = generateWrapperNode(node);
    impliedNodes.push(wrapperNode);
  }
  return impliedNodes;
}

function shouldGenerateWrapperNode(node: GUINodeData) {
  return node.wrapper;
}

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
 * Calculates the shift of the node's center from the wrapper's center, in the node's local space.
 * @param padding - The wrapper padding (left, top, right, bottom).
 * @returns The shift of the node's center.
 */
function calculateWrapperNodeShift(padding: Vector4) {
  const { x: left, y: top, z: right, w: bottom } = padding;
  const shiftX = (left - right) / 2;
  const shiftY = (bottom - top) / 2;
  return vector4(shiftX, shiftY, 0, 0);
}

/**
 * Calculates the positions of the wrapper node (in the node's parent space) and the wrapped node (in the wrapper's space),
 * so that the wrapped node stays visually in place, regardless of its pivot, rotation and scale.
 * @param node - The GUI node to wrap.
 * @param wrapperSize - The size of the wrapper node.
 * @returns The position of the wrapper node and the new position of the wrapped node.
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

function resolveWrapperSize(node: GUINodeData) {
  const { size, wrapper_padding: padding } = node;
  const width = size.x + padding.x + padding.z;
  const height = size.y + padding.y + padding.w;
  return vector4(width, height, 0, 0);
}

function sanitizeGUINodeIDs(nodes: GUINodeData[]) {
  const used: { [id: string]: true } = {};
  nodes.forEach((node) => { sanitizeGUINodeID(node, "", used); });
}

function sanitizeGUINodeID(node: GUINodeData, newParentID: string = "", used: { [id: string]: true }) {
  const id = node.id;
  let newNodeID: string;
  if (newParentID) {
    node.parent = newParentID;
  }
  if (used[node.id]) {
    let nodeIndex = 1;
    newNodeID = resolveGUINodeID(id, nodeIndex);
    while (used[newNodeID]) {
      nodeIndex += 1;
      newNodeID = resolveGUINodeID(id, nodeIndex);
    }
    node.id = newNodeID;
  }
  used[node.id] = true;
  const parentForChildren = node.id;
  if (node.children && node.children.length) {
    node.children.forEach((child) => sanitizeGUINodeID(child, parentForChildren, used));
  }
}

function resolveGUINodeID(originalID: string, index: number): string {
  return `${originalID}_${index}`;
}

function adjustGUINodeTypes(nodes: GUINodeData[]) {
  nodes.forEach(adjustGUINodeType);
}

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
 * @param nodes - The GUI nodes data.
 * @returns The flattened GUI nodes data.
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

export async function postProcessGUISpineData(spine: SpineData): Promise<SpineData> {
  removeEmptyBones(spine);
  return spine;
}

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

export async function postProcessGUISpineAttachmentsData(spine: SpineData): Promise<SpineData> {
  const { bones, slots, skins } = spine;
  const rootBone = findRootSpineBone(bones);
  const rootedBoneCoordinates = collapseBoneCoordinates(bones);
  moveAttachmentsToRoot(skins, slots, rootBone, rootedBoneCoordinates);
  return { ...spine, bones: rootBone };
}

function findRootSpineBone(bones: SpineBoneData[]) {
  const rootBone = bones.find(rootBoneFilter);
  if (!rootBone) {
    const bone = resolveDefaultRootSpineBone();
    return [bone];
  }
  return [rootBone];
}

function rootBoneFilter(bone: SpineBoneData) {
  return !bone.parent;
}

function collapseBoneCoordinates(originalBones: SpineBoneData[]) {
  const boneDepths = originalBones.reduce((depth, bone) => {
    const { name } = bone;
    let { parent } = bone;
    let boneDepth = 0;
    while (parent) {
      boneDepth += 1;
      parent = originalBones.find((bone) => bone.name === parent)?.parent;
    }
    depth[name] = boneDepth;
    return depth;
  }, {} as Record<string, number>);
  const sortedBones = originalBones.slice().sort((bone1, bone2) => {
    const depthBone1 = boneDepths[bone1.name];
    const depthBone2 = boneDepths[bone2.name];
    return depthBone1 - depthBone2; 
  });
  const originalBoneCoordinates = originalBones.reduce((coordinates, bone) => {
    const { name, x, y } = bone;
    const boneX = x ?? 0;
    const boneY = y ?? 0;
    coordinates[name] = vector4(boneX, boneY, 0, 0);
    return coordinates;
  }, {} as Record<string, Vector4>);
  const collapsedBoneCoordinates = sortedBones.reduce((coordinates, bone) => {
    const { name } = bone;
    const { parent } = bone;
    const boneCoordinates = originalBoneCoordinates[name];
    if (parent) {
      const parentCoordinates = originalBoneCoordinates[parent];
      boneCoordinates.x += parentCoordinates.x;
      boneCoordinates.y += parentCoordinates.y;
    }
    coordinates[name] = boneCoordinates;
    return coordinates;
  }, {} as Record<string, Vector4>);
  return collapsedBoneCoordinates;
}

function moveAttachmentsToRoot(skins: SpineSkinData[], slots: SpineSlotData[], collapsedBones: SpineBoneData[], rootedBoneCoordinates: Record<string, Vector4>) {
  const [ rootBone ] = collapsedBones;
  const [ { attachments } ] = skins;
  return slots.forEach((slot) => {
    const { bone, name, attachment: attachmentName } = slot;
    const boneCoordinates = rootedBoneCoordinates[bone];
    const attachment = attachments[name][attachmentName];
    slot.bone = rootBone.name;
    if (attachment.type === "mesh") {
      if (attachment.vertices) {
        for (let index = 0; index < attachment.vertices.length; index += 2) {
          attachment.vertices[index] += boneCoordinates.x;
          attachment.vertices[index + 1] += boneCoordinates.y;
        }
      }
    } else {
      attachment.x = attachment.x ? attachment.x + boneCoordinates.x : boneCoordinates.x;
      attachment.y = attachment.y ? attachment.y + boneCoordinates.y : boneCoordinates.y;
    }
  });
}

export async function postProcessGUIPSDData(psdData: PSDData): Promise<PSDData> {
  const { layers } = psdData;
  const flatLayers = flattenCenterPSDLayers(layers);
  return { ...psdData, layers: flatLayers };
}

function flattenCenterPSDLayers(layers: PSDLayerData[]): PSDLayerData[] {
  return layers;
}
