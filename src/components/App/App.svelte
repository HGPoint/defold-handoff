<!--
  @component
  Root UI component: controls, mode pages, jobs and message listeners. Blocking jobs make the controls and pages inert.
  - `mode` - UI mode the plugin was launched in.
-->

<script lang="ts">
  import "styles/styles.css";
  import ClipboardHelper from "components/ClipboardHelper";
  import Controls from "components/Controls";
  import ExportCheckReport from "components/ExportCheckReport";
  import JobBlocker from "components/JobBlocker";
  import JobList from "components/JobList";
  import Pages from "components/Pages";
  import PinnedTools from "components/PinnedTools";
  import PluginSignals from "components/PluginSignals";
  import PreferenceSignals from "components/PreferenceSignals";
  import StateSignals from "components/StateSignals";
  import Tooltip from "components/Tooltip";
  import config from "config/config.json";
  import pluginJobsState from "state/pluginJobs";
  import uiState from "state/ui";
  import uiJobsState from "state/uiJobs";
  import { filterBackgroundJobs, filterBlockingJobs } from "utilities/jobs";
  import { resolvePluginVersion } from "utilities/ui";

  export let mode: UIMode;
  const version = resolvePluginVersion();

  let pinnedToolsHeight = 0;

  function initializeUIState() {
    const state = { ...config.ui, mode };
    uiState.set(state);
  }

  initializeUIState();

  $: jobs = [ ...$pluginJobsState, ...$uiJobsState ];
  $: blockingJobs = filterBlockingJobs(jobs);
  $: backgroundJobs = filterBackgroundJobs(jobs);
  $: isBlocked = blockingJobs.length > 0;
</script>

{#if $uiState.mode}
  <div
    class="appContent"
    style:--pinned-tools-height={`${pinnedToolsHeight}px`}
    inert={isBlocked}>
      <Controls {version} />
      {#if !$uiState.collapsed}
        <PinnedTools bind:height={pinnedToolsHeight} />
        <ExportCheckReport />
        <Pages />
      {/if}
  </div>
  <JobList jobs={backgroundJobs} />
  <JobBlocker jobs={blockingJobs} />
  <ClipboardHelper />
  <Tooltip />
  <PreferenceSignals />
{/if}
<PluginSignals />
<StateSignals />
