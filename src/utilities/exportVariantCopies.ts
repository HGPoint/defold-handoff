/**
 * Makes temporary copies of the component sets behind GUI nodes that export their variants, so the generated-atlas export can move
 * the sprites of every exported variant to the generated atlas without changing the document.
 * @packageDocumentation
 */

import { copyMissingPluginData, markTemporaryLayer } from "utilities/exportCopies";
import { matchesVariantProperties, resolveExportedVariantProperties } from "utilities/exportVariantPlan";
import { findMainFigmaComponent, isFigmaComponent, isFigmaComponentInstance, isFigmaComponentSet } from "utilities/figma";
import { extractExportVariants } from "utilities/variantPipeline";

type ExportVariantCopies = {
  componentSets: ComponentSetNode[],
  variants: ComponentNode[],
}

type ExportVariantCollection = {
  componentSetCopies: Map<string, ComponentSetNode>,
  variants: Map<string, ComponentNode>,
}

/**
 * Finds the instances that export their variants: the layers themselves and every instance inside them.
 * @param layers - The layers to search.
 * @returns The instances with exported variants.
 */
function findExportVariantInstances(layers: SceneNode[]): InstanceNode[] {
  const ownInstances = layers.filter(isFigmaComponentInstance);
  const nestedInstances = layers.flatMap(layer => "findAllWithCriteria" in layer ? layer.findAllWithCriteria({ types: [ "INSTANCE" ] }) : []);
  const instances = [ ...ownInstances, ...nestedInstances ];
  return instances.filter(instance => !!extractExportVariants(instance));
}

/**
 * Copies the component set with its plugin data (GUI node settings live on the variants).
 * @param componentSet - The component set.
 * @returns The copy.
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
 * @param componentSet - The component set.
 * @param properties - The variant properties.
 * @returns The variant, or null if there is none.
 */
function findVariant(componentSet: ComponentSetNode, properties: Record<string, string>): WithNull<ComponentNode> {
  const variants = componentSet.children.filter(isFigmaComponent);
  const variant = variants.find(child => matchesVariantProperties(child.variantProperties ?? {}, properties));
  return variant ?? null;
}

/**
 * Resolves the copy of the component set, copying it the first time.
 * @param componentSet - The component set.
 * @param collection - The collection being filled.
 * @returns The copy.
 */
function resolveComponentSetCopy(componentSet: ComponentSetNode, collection: ExportVariantCollection): ComponentSetNode {
  const existingCopy = collection.componentSetCopies.get(componentSet.id);
  const copy = existingCopy ?? copyComponentSet(componentSet);
  collection.componentSetCopies.set(componentSet.id, copy);
  return copy;
}

/**
 * Moves the instance to the copy of its variant, and takes the copies of the variants it exports.
 * @param instance - The instance with exported variants.
 * @param collection - The collection being filled.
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
 * Copies the component sets behind the instances that export their variants (each set once) and moves the instances to the copies,
 * so their exported variants can be changed for the export. The copies are temporary and must be removed afterwards.
 * @param layers - The temporary export copies.
 * @returns The component set copies, and the copied variants the export shows.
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
