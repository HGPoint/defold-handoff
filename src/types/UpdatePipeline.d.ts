/**
 * Update pipeline types: stages that apply UI edits to layers.
 * @packageDocumentation
 */

/**
 * Update pipeline stages.
 */
type UpdatePipeline<TData> = {
  ensureLayer: UpdatePipelineEnsureLayer,
  extractOriginalData: UpdatePipelineExtractOriginalData<TData>,
  beforeUpdate?: UpdatePipelineBeforeUpdate<TData>,
  update: UpdatePipelineUpdate<TData>,
  updateValidator?: UpdateValidator<TData>,
  afterUpdate?: UpdatePipelineAfterUpdate<TData>,
}

/**
 * Resolves the layer to update.
 */
type UpdatePipelineEnsureLayer = (layer: DataLayer) => WithNull<DataLayer>

/**
 * Reads the layer's current data.
 */
type UpdatePipelineExtractOriginalData<TData> = (layer: DataLayer) => Promise<WithNull<TData>>

/**
 * Prepares the update.
 */
type UpdatePipelineBeforeUpdate<TData> = (layer: DataLayer, update: TData, originalData: WithNull<TData>) => Promise<TData>

/**
 * Applies the update.
 */
type UpdatePipelineUpdate<TData> = (layer: DataLayer, update: TData, originalData: WithNull<TData>) => Promise<boolean>

/**
 * Checks whether an update is valid.
 */
type UpdateValidator<TData> = (layer: DataLayer, update: TData, originalData: WithNull<TData>) => Promise<boolean>

/**
 * Runs after the update.
 */
type UpdatePipelineAfterUpdate<TData> = (layer: DataLayer, update: TData, originalData: WithNull<TData>) => Promise<void>

/**
 * Selected layer and the UI edit meant for it.
 */
type LayerUpdateData<TLayer extends BaseNode, TData> = {
  layer: TLayer,
  update: TData,
}
