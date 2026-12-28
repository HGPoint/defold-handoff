<!--
  @component
  Game designer page for several selected layers without plugin data.
-->

<script lang="ts">
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Actions title="Atlas" collapseKey="layersActionsCollapsed">
    <ActionTool label="Create Atlas" action="createAtlas" />
    <ActionTool label="Mark as Atlases" action="restoreAtlases" />
  </Actions>
</Page>
