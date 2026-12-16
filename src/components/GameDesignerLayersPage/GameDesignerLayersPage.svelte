<!--
  @component
  Game designer page for several selected layers without plugin data.
-->

<script lang="ts">
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Actions title="Atlas" collapseKey="layersActionsCollapsed">
    <ActionButton label="Create Atlas" action="createAtlas" />
    <ActionButton label="Mark as Atlases" action="restoreAtlases" />
  </Actions>
</Page>
