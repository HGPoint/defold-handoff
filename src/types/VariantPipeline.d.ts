/**
 * Variant pipeline types.
 * @packageDocumentation
 */

/**
 * Variant pipeline stages.
 */
type VariantPipeline<TData extends { layer: SceneNode }, TProcessedData> = {
  process: VariantPipelineProcess<TData, TProcessedData>,
}

/**
 * Processes a layer and its variants.
 */
type VariantPipelineProcess<TData, TProcessedData> = (data: TData) => Promise<TProcessedData>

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
