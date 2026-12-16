/**
 * Spine export types.
 * @packageDocumentation
 */

/**
 * Spine skeleton prepared for export.
 */
type SpineData = {
  name: string,
  skeleton: SpineSkeletonData,
  bones: SpineBoneData[],
  slots: SpineSlotData[],
  skins: SpineSkinData[],
  filePath: string,
}

/**
 * Spine skeleton header.
 */
type SpineSkeletonData = {
  name: string,
  spine: string,
  x?: number,
  y?: number,
  width?: number,
  height?: number,
}

/**
 * Spine bone.
 */
type SpineBoneData = {
  name: string,
  parent?: string,
  x?: number,
  y?: number,
  rotation?: number,
  scaleX?: number,
  scaleY?: number,
}

/**
 * Spine slot.
 */
type SpineSlotData = {
  name: string,
  bone: string,
  attachment: string,
  x?: number,
  y?: number,
}

/**
 * Spine skin.
 */
type SpineSkinData = {
  name: string,
  attachments: Record<string, Record<string, SpineAttachmentData>>,
}

/**
 * Spine attachment.
 */
type SpineAttachmentData = {
  path?: string,
  type?: SpineAttachmentType,
  x?: number,
  y?: number,
  rotation?: number,
  scaleX?: number,
  scaleY?: number,
  width?: number,
  height?: number,
  uvs?: number[],
  triangles?: number[],
  vertices?: number[],
  edges?: number[],
  hull?: number,
}

/**
 * Spine attachment type.
 */
type SpineAttachmentType = "region" | "boundingbox" | "mesh" | "linkedmesh" | "path" | "point" | "clipping"

/**
 * Spine file.
 */
type SerializedSpineData = SerializedData & {
  filePath: string,
}
