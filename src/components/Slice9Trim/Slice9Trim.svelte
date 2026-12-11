<script lang="ts">
  import Button from "components/Button";
  import InfoProperty from "components/InfoProperty";
  import NumberProperty from "components/NumberProperty";
  import Properties from "components/Properties";
  import PropertyTip from "components/PropertyTip";
  import SidesProperty from "components/SidesProperty";
  import selectionState from "state/selection";
  import slice9TrimSourceState from "state/slice9Trim";
  import uiState from "state/ui";
  import { createPixelImageURL, decodePNG, encodePNG } from "utilities/imageCanvas";
  import { isZeroVector, vector4 } from "utilities/math";
  import { detectSlice9Borders, fitSlice9Trim, resolveTrimmedSize, trimSlice9Image } from "utilities/slice9Trim";
  import { postMessageToPlugin } from "utilities/ui";

  const DEFAULT_MIDDLE_SIZE = 2;
  const DEFAULT_TOLERANCE = 8;

  let source: WithNull<Slice9TrimSourceData> = null;
  let image: WithNull<PixelImage> = null;
  let borders: Vector4 = vector4(0);
  let middleSize = DEFAULT_MIDDLE_SIZE;
  let tolerance = DEFAULT_TOLERANCE;
  let trimmed: WithNull<PixelImage> = null;
  let previewURL = "";
  let sizeInfo = "";

  function formatSize(size: Vector4) {
    return `${Math.round(size.x)}×${Math.round(size.y)}`;
  }

  function requestSource(_selection: SelectionUIData, collapsed?: boolean) {
    if (!collapsed) {
      postMessageToPlugin("requestSlice9TrimSource");
    }
  }

  function isSameLayer(updatedSource: WithNull<Slice9TrimSourceData>) {
    return !!source && !!updatedSource && source.layerId === updatedSource.layerId;
  }

  async function loadSource(updatedSource: WithNull<Slice9TrimSourceData>) {
    const keepBorders = isSameLayer(updatedSource);
    source = updatedSource;
    image = source ? await decodePNG(source.image) : null;
    if (source && image && !keepBorders) {
      borders = isZeroVector(source.borders) ? detectSlice9Borders(image, tolerance, source.scale) : { ...source.borders };
    }
  }

  function onDetectClick() {
    if (source && image) {
      borders = detectSlice9Borders(image, tolerance, source.scale);
    }
  }

  function updatePreview(_borders: Vector4, _middleSize: number) {
    if (source && image) {
      const layerSize = vector4(image.width / source.scale, image.height / source.scale, 0, 0);
      const fitted = fitSlice9Trim(borders, layerSize, middleSize);
      trimmed = trimSlice9Image(image, fitted.borders, fitted.middleSize, source.scale);
      previewURL = createPixelImageURL(trimmed);
      const trimmedSize = resolveTrimmedSize(fitted.borders, fitted.middleSize);
      sizeInfo = `${formatSize(layerSize)} → ${formatSize(trimmedSize)}`;
    }
  }

  async function onCreateClick() {
    if (source && image && trimmed) {
      const layerSize = vector4(image.width / source.scale, image.height / source.scale, 0, 0);
      const fitted = fitSlice9Trim(borders, layerSize, middleSize);
      const size = resolveTrimmedSize(fitted.borders, fitted.middleSize);
      const bytes = await encodePNG(trimmed);
      const result: Slice9TrimResultData = { layerId: source.layerId, image: bytes, scale: source.scale, size, borders: fitted.borders };
      postMessageToPlugin("createSlice9TrimmedCopy", { slice9TrimResult: result });
    }
  }

  $: requestSource($selectionState, $uiState.slice9TrimCollapsed);
  $: loadSource($slice9TrimSourceState);
  $: updatePreview(borders, middleSize);
</script>

<Properties title="Slice 9 Trim" collapseKey="slice9TrimCollapsed">
  {#if source && image}
    <SidesProperty label="Borders" bind:value={borders}>
      <PropertyTip>
        The parts kept as they are: corners and edges. Filled in from the layer's Slice 9, or detected.
      </PropertyTip>
    </SidesProperty>
    <NumberProperty label="Middle Size" bind:value={middleSize} />
    <NumberProperty label="Tolerance" bind:value={tolerance}>
      <PropertyTip>
        How much neighbouring columns and rows may differ (0–255 per colour channel) and still count as the same when detecting borders.
      </PropertyTip>
    </NumberProperty>
    <div class="propertiesButtonRow">
      <Button label="Detect Borders" onClick={onDetectClick} />
    </div>
    <InfoProperty label="Size" value={sizeInfo} />
    {#if previewURL}
      <div class="slice9TrimPreview">
        <img src={previewURL} width={trimmed ? trimmed.width / source.scale : undefined} alt={`${source.layerName} trimmed`} />
      </div>
    {/if}
    <div class="propertiesButtonRow">
      <Button label="Create Trimmed Copy" onClick={onCreateClick} />
    </div>
  {:else}
    <div class="slice9Empty">Rendering the layer…</div>
  {/if}
</Properties>

<style>
  .slice9TrimPreview {
    grid-column: 1 / -1;
    display: flex;
    justify-content: center;
    padding: 8px;
    background: repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50% / 16px 16px;
  }

  .slice9TrimPreview img {
    max-width: 100%;
    image-rendering: pixelated;
  }
</style>
