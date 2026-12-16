/**
 * Temporary component set copies for exporting variants with a generated atlas.
 * @packageDocumentation
 */

import { copyMissingPluginData, markTemporaryLayer } from "utilities/exportCopies";
import { matchesVariantProperties, resolveExportedVariantProperties } from "utilities/exportVariantPlan";
import { findMainFigmaComponent, isFigmaComponent, isFigmaComponentInstance, isFigmaComponentSet } from "utilities/figma";
import { extractExportVariants } from "utilities/variantPipeline";

/**
 * Component set copies and the variants to export.
 */
type ExportVariantCopies = {
  componentSets: ComponentSetNode[],
  variants: ComponentNode[],
}

/**
 * Component set copies and variants collected so far.
 */
type ExportVariantCollection = {
  componentSetCopies: Map<string, ComponentSetNode>,
  variants: Map<string, ComponentNode>,
}

/**
 * Finds the instances that export their variants, nested ones included.
 * @param layers - Layers to search.
 * @returns Instances with exported variants.
 */
function findExportVariantInstances(layers: SceneNode[]): InstanceNode[] {
  const ownInstances = layers.filter(isFigmaComponentInstance);
  const nestedInstances = layers.flatMap(layer => "findAllWithCriteria" in layer ? layer.findAllWithCriteria({ types: [ "INSTANCE" ] }) : []);
  const instances = [ ...ownInstances, ...nestedInstances ];
  return instances.filter(instance => !!extractExportVariants(instance));
}

/**
 * Copies the component set with its plugin data (GUI node settings live on the variants).
 * @param componentSet - Component set.
 * @returns Copy.
 */
function copyComponentSet(componentSet: ComponentSetNode): ComponentSetNode {
  const copy = componentSet.clone();
  figma.currentPage.appendChild(copy);
  copyMissingPluginData(componentSet, copy);
  markTemporaryLayer(copy);
  return copy;
}

/**
 * Finds the variant with the variant properties in the component set.
 * @param componentSet - Component set.
 * @param properties - Variant properties.
 * @returns Variant, or null if there is none.
 */
function findVariant(componentSet: ComponentSetNode, properties: Record<string, string>): WithNull<ComponentNode> {
  const variants = componentSet.children.filter(isFigmaComponent);
  const variant = variants.find(child => matchesVariantProperties(child.variantProperties ?? {}, properties));
  return variant ?? null;
}

/**
 * Resolves the copy of the component set, copying it the first time.
 * @param componentSet - Component set.
 * @param collection - Collection being filled.
 * @returns Copy.
 */
function resolveComponentSetCopy(componentSet: ComponentSetNode, collection: ExportVariantCollection): ComponentSetNode {
  const existingCopy = collection.componentSetCopies.get(componentSet.id);
  const copy = existingCopy ?? copyComponentSet(componentSet);
  collection.componentSetCopies.set(componentSet.id, copy);
  return copy;
}

/**
 * Moves an instance to its variant's copy and collects its exported variant copies.
 * @param instance - Instance with exported variants.
 * @param collection - Collection being filled.
 */
async function copyInstanceVariants(instance: InstanceNode, collection: ExportVariantCollection) {
  const mainComponent = await findMainFigmaComponent(instance);
  const componentSet = mainComponent?.parent;
  if (mainComponent && !mainComponent.remote && componentSet && isFigmaComponentSet(componentSet)) {
    const componentSetCopy = resolveComponentSetCopy(componentSet, collection);
    const initialProperties = mainComponent.variantProperties ?? {};
    const exportVariants = extractExportVariants(instance) ?? {};
    const exportedProperties = resolveExportedVariantProperties(initialProperties, exportVariants);
    const exportedVariants = exportedProperties.map(properties => findVariant(componentSetCopy, properties));
    const currentVariant = findVariant(componentSetCopy, initialProperties);
    if (currentVariant) {
      instance.swapComponent(currentVariant);
    }
    exportedVariants.forEach(variant => {
      if (variant) {
        collection.variants.set(variant.id, variant);
      }
    });
  }
}

/**
 * Copies the component sets of variant-exporting instances and moves the instances there.
 * @param layers - Temporary export copies.
 * @returns Component set copies, and the copied variants the export shows.
 */
export async function createExportVariantCopies(layers: SceneNode[]): Promise<ExportVariantCopies> {
  const collection: ExportVariantCollection = { componentSetCopies: new Map(), variants: new Map() };
  const instances = findExportVariantInstances(layers);
  for (const instance of instances) {
    await copyInstanceVariants(instance, collection);
  }
  const componentSets = [ ...collection.componentSetCopies.values() ];
  const variants = [ ...collection.variants.values() ];
  return { componentSets, variants };
}
