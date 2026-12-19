/**
 * Moves Spine attachments between bones while keeping where they are drawn.
 * @packageDocumentation
 */

import { readableNumber, vector4 } from "utilities/math";
import { calculateWorldTransforms, createNodeLocalTransform, decomposeNodeTransform, transformNodePoint } from "utilities/nodeTransform";
import { invertTransform, multiplyTransforms } from "utilities/transform";

/**
 * Builds a bone's transform relative to its parent bone.
 * @param bone - Bone.
 * @returns Bone with its local transform.
 */
function convertSpineBoneToLocalTransformNode(bone: SpineBoneData): LocalTransformNode {
  const { name, parent, x = 0, y = 0, rotation = 0, scaleX = 1, scaleY = 1 } = bone;
  const position = vector4(x, y, 0, 0);
  const scale = vector4(scaleX, scaleY, 1, 1);
  const local = createNodeLocalTransform(position, rotation, scale);
  return { name, parent, local };
}

/**
 * Calculates each bone's transform in the space of the root bone.
 * @param bones - Bones.
 * @param rootBone - Bone every attachment moves to.
 * @returns Transforms into the root bone's space, by bone name.
 */
export function calculateSpineBoneToRootTransforms(bones: SpineBoneData[], rootBone: SpineBoneData): Record<string, TransformMatrix> {
  const localNodes = bones.map(convertSpineBoneToLocalTransformNode);
  const worldTransforms = calculateWorldTransforms(localNodes);
  const rootWorldTransform = worldTransforms[rootBone.name];
  const rootLocalNode = convertSpineBoneToLocalTransformNode(rootBone);
  const rootTransform = rootWorldTransform ?? rootLocalNode.local;
  const inverseRootTransform = invertTransform(rootTransform);
  const entries = Object.entries(worldTransforms).map(([ name, worldTransform ]) => {
    const rootedTransform = multiplyTransforms(inverseRootTransform, worldTransform);
    return [ name, rootedTransform ] as const;
  });
  return Object.fromEntries(entries);
}

/**
 * Re-expresses an image attachment in another bone's space.
 * @param attachment - Image attachment in its own bone's space.
 * @param boneTransform - Transform from its bone's space into the new bone's space.
 * @returns Attachment in the new bone's space.
 */
export function transformSpineImageAttachment(attachment: SpineAttachmentData, boneTransform: TransformMatrix): SpineAttachmentData {
  const { x = 0, y = 0, rotation: degrees = 0, scaleX: attachmentScaleX = 1, scaleY: attachmentScaleY = 1 } = attachment;
  const position = vector4(x, y, 0, 0);
  const attachmentScale = vector4(attachmentScaleX, attachmentScaleY, 1, 1);
  const attachmentTransform = createNodeLocalTransform(position, degrees, attachmentScale);
  const combinedTransform = multiplyTransforms(boneTransform, attachmentTransform);
  const { position: combinedPosition, rotation, scale } = decomposeNodeTransform(combinedTransform);
  return {
    ...attachment,
    x: readableNumber(combinedPosition.x),
    y: readableNumber(combinedPosition.y),
    rotation: readableNumber(rotation),
    scaleX: readableNumber(scale.x),
    scaleY: readableNumber(scale.y),
  };
}

/**
 * Re-expresses mesh vertices in another bone's space.
 * @param vertices - Flat [x, y, x, y, ...] vertices in their own bone's space.
 * @param boneTransform - Transform from that bone's space into the new bone's space.
 * @returns Vertices in the new bone's space.
 */
export function transformSpineMeshVertices(vertices: number[], boneTransform: TransformMatrix): number[] {
  const transformedVertices: number[] = [];
  for (let index = 0; index < vertices.length; index += 2) {
    const vertex = vector4(vertices[index], vertices[index + 1], 0, 0);
    const transformedVertex = transformNodePoint(boneTransform, vertex);
    transformedVertices.push(readableNumber(transformedVertex.x), readableNumber(transformedVertex.y));
  }
  return transformedVertices;
}
