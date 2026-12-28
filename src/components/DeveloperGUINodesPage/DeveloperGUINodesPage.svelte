<!--
  @component
  Developer page for several selected GUI nodes.
-->

<script lang="ts">
  import GUIBundleExport from "components/GUIBundleExport";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import ToggleProperty from "components/ToggleProperty";
  import Tool from "components/Tool";
  import selectionState from "state/selection";
  import { omitNullProperties } from "utilities/objectProperties";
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
    lastSentUpdate = JSON.stringify(massProperties);
  }

  function updatePlugin(updatedProperties: PluginGUINodesData) {
    if (shouldSendUpdate()) {
      const changedProperties = omitNullProperties(updatedProperties);
      gui.forEach(guiNode => { Object.assign(guiNode, changedProperties); });
      postMessageToPlugin("updateGUI", { gui });
    }
  }

  $: updateData($selectionState);
  $: updatePlugin(massProperties);
</script>

<Page>
  <Properties title="Export Settings" collapseKey="guiNodeSpecialPropertiesCollapsed">
    <ToggleProperty label="Don't Export" bind:value={massProperties.exclude} />
    {#if !massProperties.exclude}
      <ToggleProperty label="On Screen" bind:value={massProperties.screen} />
      <ToggleProperty label="Skip" tip="guiNode.skip" bind:value={massProperties.skip} />
      <ToggleProperty label="Don't Collapse" tip="guiNode.dontCollapse" bind:value={massProperties.fixed} />
      <ToggleProperty label="Cloneable" tip="guiNode.cloneable" bind:value={massProperties.cloneable} disabled={!!$selectionState.meta?.componentSettingsLocked} />
    {/if}
  </Properties>
  {#if !massProperties.exclude}
    <Tool id="exportSection" label="Export" collapseKey="guiNodesActionsCollapsed">
      <Actions title="Export" collapseKey="guiNodesActionsCollapsed">
        <ActionTool label="Check Before Export" action="checkExport" />
        <ActionTool label="Export GUI" action="exportGUI" />
        <ActionTool label="Clone With Atlas" action="cloneWithAtlas" />
      </Actions>
    </Tool>
    <GUIBundleExport />
    <Actions title="Components" collapseKey="guiNodesComponentsCollapsed">
      <ActionTool label="Infer Properties from Figma" action="fixGUI" />
      {#if $selectionState.meta?.canPullSpriteNames}
        <ActionTool label="Pull Sprite Names from Atlases" action="pullSpriteNames" />
      {/if}
    </Actions>
    <Actions title="Atlas" collapseKey="guiNodesAtlasCollapsed">
      {#if $selectionState.layers.length > 1}
        <ActionTool label="Create Atlas" action="createAtlas" />
      {/if}
      <ActionTool label="Extract Atlas" action="pullAtlasOutOfGUI" />
    </Actions>
    <Actions title="Remove" collapseKey="guiNodesRemoveCollapsed">
      <ActionTool label="Clear GUI Settings" action="removeGUI" pinnable={false} />
    </Actions>
  {/if}
</Page>
