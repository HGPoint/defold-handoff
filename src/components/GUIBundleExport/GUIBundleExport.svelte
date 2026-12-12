<script lang="ts">
  import Button from "components/Button";
  import Properties from "components/Properties";
  import PropertyTip from "components/PropertyTip";
  import ToggleProperty from "components/ToggleProperty";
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

<Properties title="Bundle Export" collapseKey="bundleExportCollapsed">
  <ToggleProperty label="Include Atlases" bind:value={options.includeAtlases} />
  <ToggleProperty label="Used Sprites Only" bind:value={options.usedSpritesOnly} disabled={!options.includeAtlases}>
    <PropertyTip>
      Each atlas holds only the sprites the exported layers use.
    </PropertyTip>
  </ToggleProperty>
  <ToggleProperty label="Vectors as Sprites" bind:value={options.vectorsAsSprites}>
    <PropertyTip>
      A single atlas is generated for this export: every shown sprite moves to it, and vectors, shapes, image rectangles and frame backgrounds become its sprites. The Figma file is not changed.
    </PropertyTip>
  </ToggleProperty>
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
  <div class="propertiesButtonRow">
    <Button label="Export Bundle" onClick={onExportBundleClick} />
  </div>
</Properties>
