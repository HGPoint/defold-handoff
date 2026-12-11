/**
 * Plans which variants of a component set a GUI node exports with its "export variants" setting.
 * @packageDocumentation
 */

/**
 * Resolves the variant properties of every variant the node exports: the variant in use, and each exported value with the other properties kept,
 * the way the GUI export switches them one at a time.
 * @param initialProperties - The variant properties of the variant in use.
 * @param exportVariants - The exported values by variant property.
 * @returns The variant properties of the exported variants, the variant in use first.
 */
export function resolveExportedVariantProperties(initialProperties: Record<string, string>, exportVariants: Record<string, string[]>): Record<string, string>[] {
  const exportVariantPairs = Object.entries(exportVariants);
  const switchedProperties = exportVariantPairs.flatMap(([ variantName, variantValues ]) => variantValues.map(variantValue => ({ ...initialProperties, [variantName]: variantValue })));
  return [ initialProperties, ...switchedProperties ];
}

/**
 * Determines whether the variant has all the wanted variant properties.
 * @param variantProperties - The variant properties of a variant.
 * @param wantedProperties - The wanted variant properties.
 * @returns True if every wanted property matches, otherwise false.
 */
export function matchesVariantProperties(variantProperties: Record<string, string>, wantedProperties: Record<string, string>): boolean {
  const wantedPairs = Object.entries(wantedProperties);
  return wantedPairs.every(([ variantName, variantValue ]) => variantProperties[variantName] === variantValue);
}
