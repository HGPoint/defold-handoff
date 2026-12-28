<!--
  @component
  Game designer page for a selected layer without plugin data.
-->

<script lang="ts">
  import Slice9Trim from "components/Slice9Trim";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Actions title="Atlas" collapseKey="layerActionsCollapsed">
    <ActionTool label="Create Atlas" action="createAtlas" />
    <ActionTool label="Mark as Atlas" action="restoreAtlases" />
  </Actions>
  <Slice9Trim />
</Page>
