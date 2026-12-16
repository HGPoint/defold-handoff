/**
 * Builds Spine bones, slots and skins from GUI nodes.
 * @packageDocumentation
 */

import { hasExportableLayer, hasGUITexture } from "utilities/gui";
import { isZeroVector } from "utilities/math";
import { convertSpineBoneName, convertSpineBoneTransformations, convertSpineSkinImageAttachmentPosition, convertSpineSkinImageAttachmentScale, convertSpineSkinImageAttachmentSize, convertSpineSkinMeshAttachmentGeometry, convertSpineSkinMeshAttachmentHull, convertSpineSlotAttachment, convertSpineSlotName } from "utilities/spineConversion";

/**
 * Builds a bone per GUI node.
 * @param nodes - GUI nodes.
 * @returns Bones.
 */
export function generateSpineBoneData(nodes: GUINodeData[]) {
  const bones = nodes.map(convertSpineBoneData);
  return bones;
}

/**
 * Builds a bone from a GUI node.
 * @param node - GUI node.
 * @returns Bone.
 */
function convertSpineBoneData(node: GUINodeData) {
  const { parent } = node;
  const name = convertSpineBoneName(node);
  const spineBoneTransformations = convertSpineBoneTransformations(node);
  const data: SpineBoneData = {
    name,
    ...spineBoneTransformations,
  };
  if (parent) {
    data.parent = parent;
  }
  return data;
}

/**
 * Builds a slot per textured GUI node.
 * @param nodes - GUI nodes.
 * @returns Slots.
 */
export function generateSpineSlotData(nodes: GUINodeData[]) {
  const slots = nodes.reduce(spineSlotDataReducer, []);
  return slots;
}

/**
 * Adds a slot for a textured GUI node.
 * @param slots - Slots so far.
 * @param node - GUI node.
 * @returns Slots.
 */
function spineSlotDataReducer(slots: SpineSlotData[], node: GUINodeData) {
  if (hasGUITexture(node)) {
    const name = convertSpineSlotName(node);
    const attachment = convertSpineSlotAttachment(node);
    const data = {
      name,
      bone: name,
      attachment
    };
    slots.push(data);
  }
  return slots;
}

/**
 * Builds the default skin from GUI nodes.
 * @param nodes - GUI nodes.
 * @returns Skins.
 */
export function generateSpineSkinData(nodes: GUINodeData[]) {
  const attachments = nodes.reduce(spineSkinAttachmentDataReducer, {});
  const skins = [{ name: "default", attachments }];
  return skins;
}

/**
 * Adds an image or mesh attachment for a textured GUI node.
 * @param attachments - Attachments so far.
 * @param node - GUI node.
 * @returns Attachments.
 */
function spineSkinAttachmentDataReducer(attachments: Record<string, Record<string, SpineAttachmentData>>, node: GUINodeData) {
  if (hasGUITexture(node) && hasExportableLayer(node)) {
    const { id: name } = node;
    if (shouldGenerateSpineSkinImageAttachment(node)) {
      attachments[name] = generateSpineSkinImageAttachment(node);
    } else {
      attachments[name] = generateSpineSkinMeshAttachment(node);
    }
  }
  return attachments;
}

/**
 * Checks whether a node uses an image attachment rather than a slice 9 mesh.
 * @param node - GUI node.
 * @returns Whether to use an image.
 */
function shouldGenerateSpineSkinImageAttachment(node: GUINodeData) {
  const { slice9 } = node;
  return !slice9 || isZeroVector(slice9);
}

/**
 * Builds an image attachment.
 * @param node - GUI node.
 * @returns Attachment.
 */
function generateSpineSkinImageAttachment(node: GUINodeData & { texture: string, texture_size: Vector4, exportable_layer: ExportableLayer }) {
  const path = convertSpineSlotAttachment(node);
  const { x: width, y: height } = convertSpineSkinImageAttachmentSize(node);
  const { x, y, } = convertSpineSkinImageAttachmentPosition(node);
  const { x: scaleX, y: scaleY } = convertSpineSkinImageAttachmentScale(node);
  const { rotation: { z: rotation } } = node;
  const attachment: SpineAttachmentData = {
    path,
    width,
    height,
    x,
    y,
    scaleX,
    scaleY,
    rotation
  };
  return { [path]: attachment };
}

/**
 * Builds a slice 9 mesh attachment.
 * @param node - GUI node.
 * @returns Attachment.
 */
function generateSpineSkinMeshAttachment(node: GUINodeData & { texture: string, texture_size: Vector4 }) {
  const { texture_size: { x: width, y: height } } = node;
  const type: SpineAttachmentType = "mesh";
  const path = convertSpineSlotAttachment(node);
  const geometry = convertSpineSkinMeshAttachmentGeometry(node);
  const hull = convertSpineSkinMeshAttachmentHull(node);
  const attachment: SpineAttachmentData = {
    path,
    type,
    width,
    height,
    ...geometry,
    hull,
  };
  return { [path]: attachment };
}
