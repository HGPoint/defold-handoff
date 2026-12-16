/**
 * Spine export helpers and pipeline.
 * @packageDocumentation
 */

import { serializeSpineData } from "utilities/spineSerialization";

/**
 * Pipeline that serializes Spine skeletons.
 */
export const SPINE_SERIALIZATION_PIPELINE: TransformPipeline<SpineData, SerializedSpineData> = {
  transform: serializeSpineData,
};

/**
 * Gets the Spine file path; currently empty.
 * @returns File path.
 */
export function resolveSpineFilePath() {
  return "";
}

/**
 * Builds a Spine skeleton header from GUI data.
 * @param guiData - GUI data.
 * @returns Skeleton header.
 */
export function resolveSpineSkeletonData(guiData: GUIData) {
  const name = guiData.name;
  const spine = "4.2";
  return { name, spine };
}

/**
 * Creates a root bone at the origin.
 * @returns Root bone.
 */
export function resolveDefaultRootSpineBone() {
  return {
    name: "root",
    x: 0,
    y: 0,
    rotation: 0
  };
}
