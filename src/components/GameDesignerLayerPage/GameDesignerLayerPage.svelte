<!--
  @component
  Game designer page for a selected layer without plugin data.
-->

<script lang="ts">
  import Slice9Trim from "components/Slice9Trim";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Actions title="Atlas" collapseKey="layerActionsCollapsed">
    <ActionButton label="Create Atlas" action="createAtlas" />
    <ActionButton label="Mark as Atlas" action="restoreAtlases" />
  </Actions>
  <Slice9Trim />
</Page>
