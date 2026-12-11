<script lang="ts">
  import Button from "components/Button";
  import Properties from "components/Properties";
  import PropertyTip from "components/PropertyTip";
  import ToggleProperty from "components/ToggleProperty";
  import config from "config/config.json";
  import uiState from "state/ui";
  import { postMessageToPlugin } from "utilities/ui";

  export let showGUIOptions = true;

  let options: BundleExportOptions = $uiState.bundleExportOptions ?? { ...config.defaultBundleExportOptions };

  function rememberOptions(updatedOptions: BundleExportOptions) {
    $uiState.bundleExportOptions = updatedOptions;
  }

  function onExportClick() {
    postMessageToPlugin("exportCustomBundle", { bundleExportOptions: options });
  }

  $: rememberOptions(options);
</script>

<Properties title="Custom Export" collapseKey="customExportCollapsed">
  <ToggleProperty label="Include Atlases" bind:value={options.includeAtlases} />
  <ToggleProperty label="Used Sprites Only" bind:value={options.usedSpritesOnly} disabled={!options.includeAtlases} />
  <ToggleProperty label="Vectors as Sprites" bind:value={options.vectorsAsSprites}>
    <PropertyTip>
      Vectors, shapes, image rectangles and frame backgrounds are exported as sprites of an extra generated atlas. The Figma file is not changed.
    </PropertyTip>
  </ToggleProperty>
  {#if showGUIOptions}
    <ToggleProperty label="Inline Templates" bind:value={options.collapseTemplates}>
      <PropertyTip>
        Templates are exported as part of each GUI instead of as separate template files.
      </PropertyTip>
    </ToggleProperty>
    <ToggleProperty label="Write Template Files" bind:value={options.writeTemplateFiles} disabled={options.collapseTemplates}>
      <PropertyTip>
        Off: template nodes only reference template files the game already has.
      </PropertyTip>
    </ToggleProperty>
    <ToggleProperty label="All Text as Sprites" bind:value={options.textAsSprites} />
  {/if}
  <div class="propertiesButtonRow">
    <Button label="Export Bundle with These Options" onClick={onExportClick} />
  </div>
</Properties>
