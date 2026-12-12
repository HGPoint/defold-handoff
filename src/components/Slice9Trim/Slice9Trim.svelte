<script lang="ts">
  import Button from "components/Button";
  import InfoProperty from "components/InfoProperty";
  import NumberProperty from "components/NumberProperty";
  import Properties from "components/Properties";
  import PropertyTip from "components/PropertyTip";
  import SidesProperty from "components/SidesProperty";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import slice9TrimSourceState from "state/slice9Trim";
  import uiState from "state/ui";
  import { createPixelImageURL, decodePNG, encodePNG } from "utilities/imageCanvas";
  import { isZeroVector, vector4 } from "utilities/math";
  import { detectSlice9Borders, fitSlice9Trim, resolveSlice9CutZones, resolveSlice9Middle, resolveTrimmedSize, trimSlice9Image } from "utilities/slice9Trim";
  import { postMessageToPlugin } from "utilities/ui";

  const DEFAULT_MIDDLE_SIZE = 2;
  const PREVIEW_MAX_HEIGHT = 200;

  let source: WithNull<Slice9TrimSourceData> = null;
  let image: WithNull<PixelImage> = null;
  let borders: Vector4 = vector4(0);
  let middleSize = DEFAULT_MIDDLE_SIZE;
  let cutHorizontally = true;
  let cutVertically = true;
  let originalURL = "";
  let layerSize: Vector4 = vector4(0);
  let cutZones: Slice9CutZones = { columns: null, rows: null };
  let sizeInfo = "";
  let previewWidth = "";
  let previewAspectRatio = "";

  function formatSize(size: Vector4) {
    return `${Math.round(size.x)}×${Math.round(size.y)}`;
  }

  function formatPercent(value: number, total: number) {
    return `${(value / total) * 100}%`;
  }

  function resolveLayerSize(pixelImage: PixelImage, scale: number) {
    return vector4(pixelImage.width / scale, pixelImage.height / scale, 0, 0);
  }

  function resolveFittedTrim() {
    const fitted = fitSlice9Trim(borders, layerSize, middleSize);
    const cutAxes: Slice9CutAxes = { horizontal: cutHorizontally, vertical: cutVertically };
    const middle = resolveSlice9Middle(fitted.borders, layerSize, fitted.middleSize, cutAxes);
    return { borders: fitted.borders, middle };
  }

  function updatePreviewFrame(size: Vector4) {
    const aspect = size.y > 0 ? size.x / size.y : 1;
    const widthAtMaxHeight = PREVIEW_MAX_HEIGHT * aspect;
    previewWidth = `min(100%, ${widthAtMaxHeight}px)`;
    previewAspectRatio = `${size.x} / ${size.y}`;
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
    originalURL = image ? createPixelImageURL(image) : "";
    if (source && image && !keepBorders) {
      borders = isZeroVector(source.borders) ? detectSlice9Borders(image, source.scale) : { ...source.borders };
    }
  }

  function onDetectClick() {
    if (source && image) {
      borders = detectSlice9Borders(image, source.scale);
    }
  }

  function updatePreview(_image: WithNull<PixelImage>, _borders: Vector4, _middleSize: number, _cutHorizontally: boolean, _cutVertically: boolean) {
    if (source && image) {
      layerSize = resolveLayerSize(image, source.scale);
      updatePreviewFrame(layerSize);
      const fitted = resolveFittedTrim();
      cutZones = resolveSlice9CutZones(fitted.borders, layerSize, fitted.middle);
      const trimmedSize = resolveTrimmedSize(fitted.borders, fitted.middle);
      sizeInfo = `${formatSize(layerSize)} → ${formatSize(trimmedSize)}`;
    }
  }

  async function onCreateClick() {
    if (source && image) {
      const fitted = resolveFittedTrim();
      const size = resolveTrimmedSize(fitted.borders, fitted.middle);
      const trimmed = trimSlice9Image(image, fitted.borders, fitted.middle, source.scale);
      const bytes = await encodePNG(trimmed);
      const result: Slice9TrimResultData = { layerId: source.layerId, image: bytes, scale: source.scale, size, borders: fitted.borders };
      postMessageToPlugin("createSlice9TrimmedCopy", { slice9TrimResult: result });
    }
  }

  $: requestSource($selectionState, $uiState.slice9TrimCollapsed);
  $: loadSource($slice9TrimSourceState);
  $: updatePreview(image, borders, middleSize, cutHorizontally, cutVertically);
</script>

<Properties title="Slice 9 Trim" collapseKey="slice9TrimCollapsed">
  {#if source && image}
    <SidesProperty label="Borders" bind:value={borders}>
      <PropertyTip>
        The parts kept as they are: corners and edges. Filled in from the layer's Slice 9, or detected.
      </PropertyTip>
    </SidesProperty>
    <ToggleProperty label="Cut Horizontally" bind:value={cutHorizontally}>
      <PropertyTip>
        Removes the middle columns, so the copy gets narrower. Turn off to keep the full width.
      </PropertyTip>
    </ToggleProperty>
    <ToggleProperty label="Cut Vertically" bind:value={cutVertically}>
      <PropertyTip>
        Removes the middle rows, so the copy gets shorter. Turn off to keep the full height.
      </PropertyTip>
    </ToggleProperty>
    <NumberProperty label="Middle Size" bind:value={middleSize} />
    <div class="propertiesButtonRow">
      <Button label="Detect Borders" onClick={onDetectClick} />
    </div>
    <InfoProperty label="Size" value={sizeInfo} />
    {#if originalURL}
      <div class="slice9TrimPreview">
        <div class="slice9TrimCanvas" style:width={previewWidth} style:aspect-ratio={previewAspectRatio}>
          <img src={originalURL} alt={`${source.layerName} with the cut zones highlighted`} />
          {#if cutZones.columns}
            <div class="slice9TrimCut" style:left={formatPercent(cutZones.columns.start, layerSize.x)} style:width={formatPercent(cutZones.columns.end - cutZones.columns.start, layerSize.x)} style:top="0" style:height="100%"></div>
          {/if}
          {#if cutZones.rows}
            <div class="slice9TrimCut" style:top={formatPercent(cutZones.rows.start, layerSize.y)} style:height={formatPercent(cutZones.rows.end - cutZones.rows.start, layerSize.y)} style:left="0" style:width="100%"></div>
          {/if}
        </div>
      </div>
    {/if}
    <div class="propertiesButtonRow">
      <Button label="Create Trimmed Copy" onClick={onCreateClick} />
    </div>
  {:else}
    <div class="slice9Empty">Rendering the layer…</div>
  {/if}
</Properties>
