<!--
  @component
  Listens to plugin messages, updates the UI stores and runs the UI's own jobs.
-->

<script lang="ts">
  import exportCheckReportState from "state/exportCheck";
  import imageState from "state/image";
  import maintenanceReportState from "state/maintenance";
  import pluginJobsState from "state/pluginJobs";
  import selectionState from "state/selection";
  import slice9TrimSourceState from "state/slice9Trim";
  import uiState from "state/ui";
  import uiJobsState from "state/uiJobs";
  import { createJobRunner } from "utilities/jobRunner";
  import { isPluginMessage, isPluginMessagePayload, isSelectionUIData, isSelectionUpdated, onPluginMessage, postMessageToPlugin, shouldResetImage, shouldResetScroll } from "utilities/ui";
  import { waitForPaint } from "utilities/uiPaint";

  const uiJobRunner = createJobRunner({ idPrefix: "ui", publish: onUIJobsChanged });

  function onMessage(event: MessageEvent) {
    if (isPluginMessage(event)) {
      const { pluginMessage: { type, data } } = event.data;
      if (isPluginMessagePayload(data)) {
        if (type === "selectionChanged") {
          onSelectionChanged(data);
        } else if (type === "imageExtracted") {
          onImageExtracted(data);
        } else if (type === "slice9TrimSourceExtracted") {
          onSlice9TrimSourceExtracted(data);
        } else if (type === "fileScanned") {
          onFileScanned(data);
        } else if (type === "exportChecked") {
          onExportChecked(data);
        } else if (type === "jobsChanged") {
          onJobsChanged(data);
        } else {
          onPluginMessage(type, uiJobRunner, data);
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

  function onJobsChanged(data: PluginMessagePayload) {
    const { jobs = [], jobsRevision } = data;
    $pluginJobsState = jobs;
    if (jobsRevision) {
      waitForPaint()
        .then(() => { onJobsPainted(jobsRevision); })
        .catch(console.error);
    }
  }

  function onJobsPainted(jobsRevision: number) {
    postMessageToPlugin("jobsPresented", { jobsRevision });
  }

  function onUIJobsChanged(jobs: JobData[]): Promise<void> {
    $uiJobsState = jobs;
    return waitForPaint();
  }

  function onFileScanned(data: PluginMessagePayload) {
    const { maintenanceReport } = data;
    $maintenanceReportState = maintenanceReport ?? null;
  }

  function onExportChecked(data: PluginMessagePayload) {
    const { exportCheckReport } = data;
    $exportCheckReportState = exportCheckReport ?? null;
    window.scrollTo({ top: 0, behavior: "instant" });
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
