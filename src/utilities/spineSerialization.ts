/**
 * Serializes Spine skeletons into Spine JSON.
 * @packageDocumentation
 */

/**
 * Serializes a Spine skeleton.
 * @param spineData - Spine data.
 * @returns Spine file.
 */
export async function serializeSpineData(spineData: SpineData): Promise<SerializedSpineData> {
  const { name, bones, slots, skins, filePath } = spineData;
  const serializedSkeleton = serializeSpineSkeletonData(spineData);
  const serializedBones = serializeSpineBoneData(bones);
  const serializedSlots = serializeSpineSlotData(slots);
  const serializedSkins = serializeSpineSkinData(skins);
  const data = `{\n${serializedSkeleton},\n${serializedBones},\n${serializedSlots},\n${serializedSkins}\n}`.trim();
  return {
    name,
    data,
    filePath
  };
}

/**
 * Serializes the skeleton header.
 * @param spineData - Spine data.
 * @returns JSON fragment.
 */
function serializeSpineSkeletonData(spineData: SpineData): string {
  const { skeleton: { name, spine } } = spineData;
  return `"${name}": { "spine": "${spine}" }`;
}

/**
 * Serializes bones.
 * @param bones - Bones.
 * @returns JSON fragment.
 */
function serializeSpineBoneData(bones: SpineBoneData[]): string {
  return `"bones": ${JSON.stringify(bones)}`;
}

/**
 * Serializes slots.
 * @param slots - Slots.
 * @returns JSON fragment.
 */
function serializeSpineSlotData(slots: SpineSlotData[]): string {
  return `"slots": ${JSON.stringify(slots)}`;
}

/**
 * Serializes skins.
 * @param skins - Skins.
 * @returns JSON fragment.
 */
function serializeSpineSkinData(skins: SpineSkinData[]): string {
  return `"skins": ${JSON.stringify(skins)}`;
}
