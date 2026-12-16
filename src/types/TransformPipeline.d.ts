/**
 * Transform pipeline types: stages that turn layers into export data.
 * @packageDocumentation
 */

/**
 * Transform pipeline stages.
 */
type TransformPipeline<TData, TTransformedData> = {
  extractResources?: TransformPipelineExtractResources<TData>,
  beforeTransform?: TransformPipelineBeforeTransform<TData>,
  transform: TransformPipelineTransform<TData, TTransformedData>,
  afterTransform?: TransformPipelineAfterTransform<TTransformedData>,
  transformValidator?: TransformValidator<TTransformedData>,
}

/**
 * Collects resources before transforming.
 */
type TransformPipelineExtractResources<TData> = (input: TData) => Promise<PipelineResources>

/**
 * Prepares input before transforming.
 */
type TransformPipelineBeforeTransform<TData> = (input: TData) => Promise<TData>

/**
 * Transforms input into output.
 */
type TransformPipelineTransform<TData, TTransformedData> = (input: TData, resources?: PipelineResources) => Promise<TTransformedData>

/**
 * Post-processes output.
 */
type TransformPipelineAfterTransform<TTransformedData> = (input: TTransformedData) => Promise<TTransformedData>

/**
 * Checks whether output is valid.
 */
type TransformValidator<TTransformedData> = (data: TTransformedData) => Promise<boolean>

/**
 * Resources collected for a transform.
 */
type PipelineResources = {
  textures?: TextureResourceData,
  fonts?: FontData,
  layers?: LayerData,
  spines?: SpineResourceData,
}

/**
 * Collects data from a layer and its variants.
 */
type VariantExtractor<TData> = (layer: ExportableLayer, skipVariants?: boolean) => Promise<TData>
