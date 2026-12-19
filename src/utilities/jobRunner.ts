/**
 * Job runner: the imperative shell that tracks running jobs for the plugin or the UI.
 * @packageDocumentation
 */

import { addJob, applyJobProgress, createJob, findConflictingJob, findJob, formatJobConflictMessage, isJobListBlocking, removeJob, replaceJob, shouldPublishJobProgress } from "utilities/jobs";

/**
 * Checks whether a progress update should reach the subscriber.
 * @param publishedJobs - Jobs as last published.
 * @param nextJob - Updated job.
 * @param elapsed - Milliseconds since the last publish.
 * @returns Whether to publish.
 */
function shouldPublishJob(publishedJobs: JobData[], nextJob: JobData, elapsed: number): boolean {
  const publishedJob = findJob(publishedJobs, nextJob.id);
  return !publishedJob || shouldPublishJobProgress(publishedJob, nextJob, elapsed);
}

/**
 * Creates a job runner. A job's task starts only once the job is on screen, and its result comes back only once the job is gone from the screen, since heavy work holds the thread the UI paints on.
 * A job may not start while a blocking job runs, and a blocking job may not start while any job runs.
 * @param options - Id prefix, the subscriber of job list changes and the clock.
 * @returns Job runner.
 */
export function createJobRunner(options: JobRunnerOptions): JobRunner {
  const { idPrefix, publish, now = Date.now } = options;
  let jobs: JobData[] = [];
  let publishedJobs: JobData[] = [];
  let publishedAt = 0;
  let startedCount = 0;

  function publishJobs(nextJobs: JobData[]): Promise<void> {
    jobs = nextJobs;
    publishedJobs = nextJobs;
    publishedAt = now();
    return publish(nextJobs);
  }

  async function startJob(definition: JobDefinition): Promise<JobData> {
    const conflictingJob = findConflictingJob(jobs, definition);
    if (conflictingJob) {
      const message = formatJobConflictMessage(conflictingJob);
      throw new Error(message);
    }
    startedCount += 1;
    const job = createJob(`${idPrefix}-${startedCount}`, definition);
    const nextJobs = addJob(jobs, job);
    await publishJobs(nextJobs);
    return job;
  }

  async function reportJobProgress(id: string, update: JobProgressUpdate): Promise<void> {
    const job = findJob(jobs, id);
    if (job) {
      const nextJob = applyJobProgress(job, update);
      const nextJobs = replaceJob(jobs, nextJob);
      const elapsed = now() - publishedAt;
      if (shouldPublishJob(publishedJobs, nextJob, elapsed)) {
        await publishJobs(nextJobs);
      } else {
        jobs = nextJobs;
      }
    }
  }

  function finishJob(id: string): Promise<void> {
    const nextJobs = removeJob(jobs, id);
    return publishJobs(nextJobs);
  }

  async function run<TResult>(definition: JobDefinition, task: JobTask<TResult>): Promise<TResult> {
    const job = await startJob(definition);
    const reportProgress: JobProgressReporter = update => reportJobProgress(job.id, update);
    try {
      const result = await task(reportProgress);
      return result;
    } finally {
      await finishJob(job.id);
    }
  }

  function isBlocked(): boolean {
    return isJobListBlocking(jobs);
  }

  return { run, isBlocked };
}
