<!--
  @component
  Strip at the bottom of the UI listing background jobs.
  - `jobs` - Running background jobs.
-->

<script lang="ts">
  import JobProgress from "components/JobProgress";

  export let jobs: JobData[];
</script>

{#if jobs.length}
  <div
    class="jobList"
    role="status"
    aria-live="polite">
      {#each jobs as job (job.id)}
        <JobProgress {job} />
      {/each}
  </div>
{/if}
