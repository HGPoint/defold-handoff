/**
 * Plans which variants a GUI node exports with its export variants setting.
 * @packageDocumentation
 */

/**
 * Lists the variant properties of every variant a node exports.
 * @param initialProperties - The variant properties of the variant in use.
 * @param exportVariants - The exported values by variant property.
 * @returns Variant properties, the variant in use first.
 */
export function resolveExportedVariantProperties(initialProperties: Record<string, string>, exportVariants: Record<string, string[]>): Record<string, string>[] {
  const exportVariantPairs = Object.entries(exportVariants);
  const switchedProperties = exportVariantPairs.flatMap(([ variantName, variantValues ]) => variantValues.map(variantValue => ({ ...initialProperties, [variantName]: variantValue })));
  return [ initialProperties, ...switchedProperties ];
}

/**
 * Checks whether the variant has all the wanted variant properties.
 * @param variantProperties - Variant properties of a variant.
 * @param wantedProperties - Wanted variant properties.
 * @returns Whether every wanted property matches.
 */
export function matchesVariantProperties(variantProperties: Record<string, string>, wantedProperties: Record<string, string>): boolean {
  const wantedPairs = Object.entries(wantedProperties);
  return wantedPairs.every(([ variantName, variantValue ]) => variantProperties[variantName] === variantValue);
}
