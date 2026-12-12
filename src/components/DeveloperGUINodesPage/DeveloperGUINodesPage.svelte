<script lang="ts">
  import CustomExport from "components/CustomExport";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { postMessageToPlugin } from "utilities/ui";

  let { gui } = $selectionState;
  let massProperties = generateMassProperties(gui);
  let lastSentUpdate = JSON.stringify(massProperties);

  function resolveProperty(gui: PluginGUINodeData[], key: keyof PluginGUINodesData) {
    let values = gui.map(node => node[key]);
    let [ firstValue ] = values;
    if (values.every(value => value === firstValue)) {
      return firstValue;
    }
    return null;
  }

  function generateMassProperties(gui: PluginGUINodeData[]) {
    return {
      exclude: resolveProperty(gui, "exclude"),
      screen: resolveProperty(gui, "screen"),
      skip: resolveProperty(gui, "skip"),
      fixed: resolveProperty(gui, "fixed"),
      cloneable: resolveProperty(gui, "cloneable"),
    };         
  }

  function shouldSendUpdate() {
    const massPropertiesString = JSON.stringify(massProperties);
    if (massPropertiesString !== lastSentUpdate) {
      lastSentUpdate = massPropertiesString;
      return true;
    }
    return false;
  }

  function updateData(_selection: SelectionUIData) {
    ({ gui } = $selectionState);
    massProperties = generateMassProperties(gui);
  }

  function updatePlugin(updatedProperties: PluginGUINodesData) {
    if (shouldSendUpdate()) {
      gui.forEach(guiNode => { Object.assign(guiNode, updatedProperties); });
      postMessageToPlugin("updateGUI", { gui });
    }
  }

  $: updateData($selectionState);
  $: updatePlugin(massProperties);
</script>

<Page>
  <Properties title="Export Settings" collapseKey="guiNodeSpecialPropertiesCollapsed">
    <ToggleProperty label="Don't Export" bind:value={massProperties.exclude} />
    <ToggleProperty label="On Screen" bind:value={massProperties.screen} disabled={massProperties.exclude} />
    <ToggleProperty label="Skip Node, Keep Children" bind:value={massProperties.skip} disabled={massProperties.exclude} />
    <ToggleProperty label="Keep as Separate Node" bind:value={massProperties.fixed} disabled={massProperties.exclude} />
    <ToggleProperty label="Export Once (Duplicated in Code)" bind:value={massProperties.cloneable} disabled={massProperties.exclude} />
  </Properties>
  <Actions title="Tools" collapseKey="guiNodesToolsCollapsed">
    <ActionButton label="Infer Properties from Figma" action="fixGUI" />
    {#if $selectionState.meta?.canPullSpriteNames}
      <ActionButton label="Pull Sprite Names from Atlases" action="pullSpriteNames" />
    {/if}
    <ActionButton label="Pull Out Atlas" action="pullAtlasOutOfGUI" />
    <ActionButton label="Clone With Atlas" action="cloneWithAtlas" />
    <ActionButton label="Clear GUI Settings" action="removeGUI" />
  </Actions>
  <Actions title="Export" collapseKey="guiNodesActionsCollapsed">
    <ActionButton label="Export GUI" action="exportGUI" />
    <ActionButton label="Export Bundle" action="exportBundle" />
    <ActionButton label="Export Bundle (Vectors as Sprites)" action="exportGeneratedAtlasBundle" />
    <ActionButton label="Export Bundle (Used Sprites Only)" action="exportBareBundle" />
    <ActionButton label="Export Bundle (Skip Templates)" action="exportBundleWithoutTemplates" />
  </Actions>
  <CustomExport />
  {#if $selectionState.layers.length > 1}
    <Actions title="Atlas" collapseKey="layersActionsCollapsed">
      <ActionButton label="Create Atlas" action="createAtlas" />
    </Actions>
  {/if}
</Page>
