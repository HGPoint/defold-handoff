<!--
  @component
  Developer page for project settings, shown with nothing selected.
-->

<script lang="ts">
  import DimensionsProperty from "components/DimensionsProperty";
  import InfoProperty from "components/InfoProperty";
  import NumberProperty from "components/NumberProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import TextProperty from "components/TextProperty";
  import TextSetProperty from "components/TextSetProperty";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { resolveTargetScaleRatio } from "utilities/targetScale";
  import { postMessageToPlugin } from "utilities/ui";

  let { project } = $selectionState;
  let lastSentUpdate = JSON.stringify(project);

  function shouldSendUpdate() {
    const projectString = JSON.stringify(project);
    if (projectString !== lastSentUpdate) {
      lastSentUpdate = projectString;
      return true;
    }
    return false;
  }

  function updatePlugin(_updatedProject: ProjectData) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateProject", { project });
    }
  }

  function formatExportRatio({ designScale, targetScale }: ProjectData) {
    const ratio = resolveTargetScaleRatio(designScale, targetScale);
    return `×${Math.round(ratio * 1000) / 1000}`;
  }

  function updateData(_selection: SelectionUIData) {
    ({ project } = $selectionState);
    lastSentUpdate = JSON.stringify(project);
  }

  $: updateData($selectionState);
  $: updatePlugin(project);
</script>

{#if project}
  <Page>
    <Properties title="Screen">
      <DimensionsProperty label="Screen Size" bind:value={project.screenSize} tip="project.screenSize" />
      <NumberProperty label="Design Scale" bind:value={project.designScale} />
      <NumberProperty label="Target Scale" bind:value={project.targetScale} tip="project.targetScale" />
      <InfoProperty label="Export Ratio" value={formatExportRatio(project)} />
    </Properties>
    <Properties title="Folders">
      <TextProperty label="Assets Path" bind:value={project.paths.assetsPath} />
      <TextProperty label="Atlases Path" bind:value={project.paths.atlasAssetsPath} />
      <TextProperty label="Images Path" bind:value={project.paths.imageAssetsPath} />
      <TextProperty label="Fonts Path" bind:value={project.paths.fontAssetsPath} />
      <TextProperty label="Spines Path" bind:value={project.paths.spineAssetsPath} />
    </Properties>
    <Properties title="Fonts">
      <NumberProperty label="Font Size" bind:value={project.fontSize} />
      <NumberProperty label="Outline Ratio" bind:value={project.fontStrokeRatio} />
      <TextSetProperty label="Font Families" action="Add Font" bind:value={project.fontFamilies} />
    </Properties>
    <Properties title="Options">
      <TextProperty label="Skip Prefix" bind:value={project.autoskip} tip="project.skipPrefix" />
      <ToggleProperty label="Omit Defaults" bind:value={project.omitDefaultValues} />
    </Properties>
  </Page>
{/if}
