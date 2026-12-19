/**
 * Gives a Spine skeleton a single root bone, which Spine requires.
 * @packageDocumentation
 */

/**
 * Preferred name of an added root bone.
 */
const SPINE_ROOT_BONE_NAME = "root";

/**
 * Checks whether a bone has no parent.
 * @param bone - Bone.
 * @returns Whether it is a root bone.
 */
export function isSpineRootBone(bone: SpineBoneData): boolean {
  return !bone.parent;
}

/**
 * Finds a root bone name no existing bone uses: "root", then "root_1", "root_2"...
 * @param bones - Bones.
 * @returns Free name.
 */
export function resolveUniqueSpineRootBoneName(bones: SpineBoneData[]): string {
  const names = new Set(bones.map((bone) => bone.name));
  let suffix = 0;
  let name = SPINE_ROOT_BONE_NAME;
  while (names.has(name)) {
    suffix += 1;
    name = `${SPINE_ROOT_BONE_NAME}_${suffix}`;
  }
  return name;
}

/**
 * Attaches a parentless bone to the root bone.
 * @param bone - Bone.
 * @param rootName - Root bone name.
 * @returns Bone with a parent.
 */
function attachSpineBoneToRoot(bone: SpineBoneData, rootName: string): SpineBoneData {
  return isSpineRootBone(bone) ? { ...bone, parent: rootName } : bone;
}

/**
 * Puts every top-level bone under one new root bone at the origin when there is more than one. Top-level bones are placed relative to the origin, so nothing moves.
 * @param bones - Bones, parents before children.
 * @returns Bones with a single root, listed first.
 */
export function ensureSingleSpineRootBone(bones: SpineBoneData[]): SpineBoneData[] {
  const rootBones = bones.filter(isSpineRootBone);
  const needsRoot = rootBones.length > 1;
  const rootName = resolveUniqueSpineRootBoneName(bones);
  const rootBone: SpineBoneData = { name: rootName };
  const attachedBones = bones.map((bone) => attachSpineBoneToRoot(bone, rootName));
  return needsRoot ? [ rootBone, ...attachedBones ] : bones;
}
