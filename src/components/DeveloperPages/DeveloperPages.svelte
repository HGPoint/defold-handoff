<!--
  @component
  Developer mode: shows the page matching the selection.
-->

<script lang="ts">
  import AtlasSpritePage from "components/AtlasSpritePage";
  import AtlasSpritesPage from "components/AtlasSpritesPage";
  import DeveloperAtlasPage from "components/DeveloperAtlasPage";
  import DeveloperAtlasesPage from "components/DeveloperAtlasesPage";
  import DeveloperGUINodePage from "components/DeveloperGUINodePage";
  import DeveloperGUINodesPage from "components/DeveloperGUINodesPage";
  import DeveloperLayerPage from "components/DeveloperLayerPage";
  import DeveloperLayersPage from "components/DeveloperLayersPage";
  import DeveloperProjectPage from "components/DeveloperProjectPage";
  import DeveloperSectionPage from "components/DeveloperSectionPage";
  import DeveloperSectionsPage from "components/DeveloperSectionsPage";
  import selectionState from "state/selection";
  import { areMultipleAtlasesSelected, areMultipleSpritesSelected, areMultipleGUINodesSelected, areMultipleLayersSelected, areMultipleSectionsSelected, isAtlasSelected, isGUINodeSelected, isLayerSelected, isSectionSelected, isSpriteSelected } from "utilities/selection";
</script>

{#if $selectionState}
  {#if areMultipleSectionsSelected($selectionState)}
    <DeveloperSectionsPage />
  {:else if isSectionSelected($selectionState)}
    <DeveloperSectionPage />
  {:else if areMultipleAtlasesSelected($selectionState)}
    <DeveloperAtlasesPage />
  {:else if isAtlasSelected($selectionState)}
    <DeveloperAtlasPage />
  {:else if areMultipleSpritesSelected($selectionState)}
    <AtlasSpritesPage />
  {:else if isSpriteSelected($selectionState)}
    <AtlasSpritePage />
  {:else if areMultipleGUINodesSelected($selectionState)}
    <DeveloperGUINodesPage />
  {:else if isGUINodeSelected($selectionState)}
    <DeveloperGUINodePage />
  {:else if areMultipleLayersSelected($selectionState)}
    <DeveloperLayersPage />
  {:else if isLayerSelected($selectionState)}
    <DeveloperLayerPage />
  {:else}
    <DeveloperProjectPage />
  {/if}
{/if}
