<!--
  @component
  Game designer mode: shows the page matching the selection.
-->

<script lang="ts">
  import AtlasSpritePage from "components/AtlasSpritePage";
  import AtlasSpritesPage from "components/AtlasSpritesPage";
  import GameDesignerAtlasPage from "components/GameDesignerAtlasPage";
  import GameDesignerAtlasesPage from "components/GameDesignerAtlasesPage";
  import GameDesignerGameObjectPage from "components/GameDesignerGameObjectPage";
  import GameDesignerGameObjectsPage from "components/GameDesignerGameObjectsPage";
  import GameDesignerLayerPage from "components/GameDesignerLayerPage";
  import GameDesignerLayersPage from "components/GameDesignerLayersPage";
  import GameDesignerSectionPage from "components/GameDesignerSectionPage";
  import GameDesignerSectionsPage from "components/GameDesignerSectionsPage";
  import selectionState from "state/selection";
  import { areMultipleAtlasesSelected, areMultipleSpritesSelected, areMultipleGameObjectsSelected, areMultipleLayersSelected, areMultipleSectionsSelected, isAtlasSelected, isGameObjectSelected, isLayerSelected, isSectionSelected, isSpriteSelected } from "utilities/selection";
</script>

{#if $selectionState}
  {#if areMultipleSectionsSelected($selectionState)}
    <GameDesignerSectionsPage />
  {:else if isSectionSelected($selectionState)}
    <GameDesignerSectionPage />
  {:else if areMultipleAtlasesSelected($selectionState)}
    <GameDesignerAtlasesPage />
  {:else if isAtlasSelected($selectionState)}
    <GameDesignerAtlasPage />
  {:else if areMultipleSpritesSelected($selectionState)}
    <AtlasSpritesPage />
  {:else if isSpriteSelected($selectionState)}
    <AtlasSpritePage />
  {:else if areMultipleGameObjectsSelected($selectionState)}
    <GameDesignerGameObjectsPage />
  {:else if isGameObjectSelected($selectionState)}
    <GameDesignerGameObjectPage />
  {:else if areMultipleLayersSelected($selectionState)}
    <GameDesignerLayersPage />
  {:else if isLayerSelected($selectionState)}
    <GameDesignerLayerPage />
  {/if}
{/if}
