<!--
  @component
  One running job: label, current step and a progress bar, which moves back and forth while the progress is unknown.
  - `job` - Running job.
-->

<script lang="ts">
  import { formatJobProgress, resolveJobProgressRatio } from "utilities/jobs";

  export let job: JobData;

  $: ratio = resolveJobProgressRatio(job);
  $: count = formatJobProgress(job);
  $: fillWidth = ratio === null ? null : `${ratio * 100}%`;
</script>

<div class="job">
  <div class="jobHeader">
    <span class="jobLabel">{job.label}</span>
    {#if count}
      <span class="jobCount">{count}</span>
    {/if}
  </div>
  {#if job.step}
    <div class="jobStep">{job.step}</div>
  {/if}
  <div
    class="jobBar"
    class:jobBar-is-indeterminate={ratio === null}>
      <div
        class="jobBarFill"
        style:width={fillWidth}></div>
  </div>
</div>
