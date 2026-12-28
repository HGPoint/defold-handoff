<!--
  @component
  Bundle export options and button for GUI.
-->

<script lang="ts">
  import Button from "components/Button";
  import Properties from "components/Properties";
  import ToggleProperty from "components/ToggleProperty";
  import Tool from "components/Tool";
  import config from "config/config.json";
  import uiState from "state/ui";
  import { postMessageToPlugin } from "utilities/ui";

  let options: BundleExportOptions = $uiState.bundleExportOptions ?? { ...config.defaultBundleExportOptions };

  function rememberOptions(updatedOptions: BundleExportOptions) {
    $uiState.bundleExportOptions = updatedOptions;
  }

  function onExportBundleClick() {
    postMessageToPlugin("exportBundle", { bundleExportOptions: options });
  }

  $: rememberOptions(options);
</script>

<Tool id="bundleExportSection" label="Bundle Export" collapseKey="bundleExportCollapsed">
  <Properties title="Bundle Export" collapseKey="bundleExportCollapsed">
    <ToggleProperty label="Include Atlases" bind:value={options.includeAtlases} />
    <ToggleProperty label="Used Sprites Only" bind:value={options.usedSpritesOnly} disabled={!options.includeAtlases} tip="bundleExport.usedSpritesOnly" />
    <ToggleProperty label="Dynamic Atlas" bind:value={options.vectorsAsSprites} tip="bundleExport.vectorsAsSprites" />
    <ToggleProperty label="Inline Templates" bind:value={options.collapseTemplates} tip="bundleExport.inlineTemplates" />
    <ToggleProperty label="Write Template Files" bind:value={options.writeTemplateFiles} disabled={options.collapseTemplates} tip="bundleExport.writeTemplateFiles" />
    <ToggleProperty label="All Text as Sprites" bind:value={options.textAsSprites} />
    <div class="propertiesButtonRow">
      <Button label="Export Bundle" onClick={onExportBundleClick} />
    </div>
  </Properties>
</Tool>
