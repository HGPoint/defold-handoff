<!--
  @component
  Listens to plugin messages and updates the UI stores.
-->

<script lang="ts">
  import imageState from "state/image";
  import maintenanceReportState from "state/maintenance";
  import selectionState from "state/selection";
  import slice9TrimSourceState from "state/slice9Trim";
  import uiState from "state/ui";
  import { isPluginMessage, isPluginMessagePayload, isSelectionUIData, isSelectionUpdated, isUIMode, onPluginMessage, shouldResetImage, shouldResetScroll } from "utilities/ui";

  function onMessage(event: MessageEvent) {
    if (isPluginMessage(event)) {
      const { pluginMessage: { type, data } } = event.data;
      if (isPluginMessagePayload(data)) {
        if (type === "selectionChanged") {
          onSelectionChanged(data);
        } else if (type === "modeChanged") {
          onModeChanged(data);
        } else if (type === "imageExtracted") {
          onImageExtracted(data);
        } else if (type === "slice9TrimSourceExtracted") {
          onSlice9TrimSourceExtracted(data);
        } else if (type === "fileScanned") {
          onFileScanned(data);
        } else {
          onPluginMessage(type, data);
        }
      }
    }
  }

  function onSelectionChanged(data: PluginMessagePayload) {
    const { selection } = data;
    if (isSelectionUIData(selection) && isSelectionUpdated(selection, $selectionState)) {
      $uiState.resetScroll = shouldResetScroll(selection, $selectionState);
      if (shouldResetImage(selection, $selectionState)) {
        $imageState = null;
      }
      $selectionState = selection;
    }
  }

  function onModeChanged(data: PluginMessagePayload) {
    const { mode } = data;
    if (mode && isUIMode(mode)) {
      $uiState.mode = mode;
    }
  }

  function onFileScanned(data: PluginMessagePayload) {
    const { maintenanceReport } = data;
    $maintenanceReportState = maintenanceReport ?? null;
  }

  function onSlice9TrimSourceExtracted(data: PluginMessagePayload) {
    const { slice9TrimSource } = data;
    if (slice9TrimSource) {
      $slice9TrimSourceState = slice9TrimSource;
    }
  }

  function onImageExtracted(data: PluginMessagePayload) {
    const { image } = data;
    if (image) {
      $imageState = image;
    }
  }
</script>

<svelte:window on:message={onMessage} />
