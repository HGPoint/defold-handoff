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
