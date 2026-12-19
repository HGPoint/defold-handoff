<!--
  @component
  Overlay that covers the UI while blocking jobs run.
  - `jobs` - Running blocking jobs.
-->

<script lang="ts">
  import JobProgress from "components/JobProgress";

  export let jobs: JobData[];
</script>

{#if jobs.length}
  <div
    class="jobBlocker"
    role="status"
    aria-live="polite"
    aria-busy="true">
      <div class="jobBlockerPanel">
        {#each jobs as job (job.id)}
          <JobProgress {job} />
        {/each}
      </div>
  </div>
{/if}
