/**
 * Pure job list transitions and formatting.
 * @packageDocumentation
 */

/**
 * Smallest change of the completed share that is worth publishing, so long loops don't flood the UI.
 */
const JOB_PROGRESS_PUBLISH_STEP = 0.01;

/**
 * Shortest time between two published moves of a progress bar, in milliseconds; each publish waits for a paint.
 */
const JOB_PROGRESS_PUBLISH_INTERVAL = 100;

/**
 * Creates a running job without progress.
 * @param id - Job id.
 * @param definition - Job definition.
 * @returns Job.
 */
export function createJob(id: string, definition: JobDefinition): JobData {
  const { label, blocking } = definition;
  return { id, label, blocking, progress: null, step: null };
}

/**
 * Adds a job to the end of the list.
 * @param jobs - Running jobs.
 * @param job - Job to add.
 * @returns Next job list.
 */
export function addJob(jobs: JobData[], job: JobData): JobData[] {
  return [ ...jobs, job ];
}

/**
 * Removes a job from the list.
 * @param jobs - Running jobs.
 * @param id - Id of the job to remove.
 * @returns Next job list.
 */
export function removeJob(jobs: JobData[], id: string): JobData[] {
  return jobs.filter(job => job.id !== id);
}

/**
 * Replaces the job that has the same id.
 * @param jobs - Running jobs.
 * @param nextJob - Updated job.
 * @returns Next job list.
 */
export function replaceJob(jobs: JobData[], nextJob: JobData): JobData[] {
  return jobs.map(job => job.id === nextJob.id ? nextJob : job);
}

/**
 * Finds a job by id.
 * @param jobs - Running jobs.
 * @param id - Job id.
 * @returns Job, or null if it is not running.
 */
export function findJob(jobs: JobData[], id: string): WithNull<JobData> {
  return jobs.find(job => job.id === id) ?? null;
}

/**
 * Clamps reported progress to a valid range.
 * @param update - Reported progress.
 * @returns Progress, or null when the total is unknown.
 */
function resolveJobProgress(update: JobProgressUpdate): WithNull<JobProgressData> {
  const { completed, total } = update;
  if (total > 0) {
    const clampedCompleted = Math.min(Math.max(completed, 0), total);
    return { completed: clampedCompleted, total };
  }
  return null;
}

/**
 * Applies reported progress to a job; a missing step keeps the current one.
 * @param job - Job to update.
 * @param update - Reported progress.
 * @returns Updated job.
 */
export function applyJobProgress(job: JobData, update: JobProgressUpdate): JobData {
  const progress = resolveJobProgress(update);
  const step = update.step ?? job.step;
  return { ...job, progress, step };
}

/**
 * Builds the progress update for one stage of a fixed list of stages.
 * @param steps - Stage names in order.
 * @param step - Current stage.
 * @returns Progress update; the stages before the current one count as completed.
 */
export function createJobStepUpdate(steps: string[], step: string): JobProgressUpdate {
  const completed = Math.max(steps.indexOf(step), 0);
  return { completed, total: steps.length, step };
}

/**
 * Reports nothing; the default reporter of tasks run outside a job.
 * @param _update - Ignored progress.
 */
export async function ignoreJobProgress(_update: JobProgressUpdate): Promise<void> {}

/**
 * Checks whether any running job blocks the UI.
 * @param jobs - Running jobs.
 * @returns Whether the UI is blocked.
 */
export function isJobListBlocking(jobs: JobData[]): boolean {
  return jobs.some(job => job.blocking);
}

/**
 * Finds the running job that keeps a new job from starting: any blocking job, or any job at all when the new one blocks.
 * @param jobs - Running jobs.
 * @param definition - Definition of the new job.
 * @returns Conflicting job, or null if the new job can start.
 */
export function findConflictingJob(jobs: JobData[], definition: JobDefinition): WithNull<JobData> {
  const blockingJob = jobs.find(job => job.blocking) ?? null;
  const [ firstJob = null ] = jobs;
  return blockingJob ?? (definition.blocking ? firstJob : null);
}

/**
 * Formats the message shown when a job cannot start.
 * @param job - Conflicting job.
 * @returns Message.
 */
export function formatJobConflictMessage(job: JobData): string {
  return `Wait for "${job.label}" to finish`;
}

/**
 * Resolves the completed share of a job.
 * @param job - Job.
 * @returns Share from 0 to 1, or null when the job's progress is unknown.
 */
export function resolveJobProgressRatio(job: JobData): WithNull<number> {
  const { progress } = job;
  return progress ? progress.completed / progress.total : null;
}

/**
 * Formats a job's progress as a count.
 * @param job - Job.
 * @returns Count such as "3 / 10", or an empty string when the progress is unknown.
 */
export function formatJobProgress(job: JobData): string {
  const { progress } = job;
  return progress ? `${progress.completed} / ${progress.total}` : "";
}

/**
 * Checks whether a job changed enough to publish: a new step, a known or unknown progress, the finish, or a visible move of the bar some time after the last publish.
 * @param previousJob - Job as last published.
 * @param nextJob - Updated job.
 * @param elapsed - Milliseconds since the last publish.
 * @returns Whether to publish the update.
 */
export function shouldPublishJobProgress(previousJob: JobData, nextJob: JobData, elapsed: number): boolean {
  const previousRatio = resolveJobProgressRatio(previousJob);
  const nextRatio = resolveJobProgressRatio(nextJob);
  const isStepChanged = previousJob.step !== nextJob.step;
  const isKnownChanged = (previousRatio === null) !== (nextRatio === null);
  const isFinished = nextRatio === 1 && previousRatio !== 1;
  const isMoved = previousRatio !== null && nextRatio !== null && Math.abs(nextRatio - previousRatio) >= JOB_PROGRESS_PUBLISH_STEP && elapsed >= JOB_PROGRESS_PUBLISH_INTERVAL;
  return isStepChanged || isKnownChanged || isFinished || isMoved;
}

/**
 * Picks the jobs that block the UI.
 * @param jobs - Running jobs.
 * @returns Blocking jobs.
 */
export function filterBlockingJobs(jobs: JobData[]): JobData[] {
  return jobs.filter(job => job.blocking);
}

/**
 * Picks the jobs that run in the background.
 * @param jobs - Running jobs.
 * @returns Background jobs.
 */
export function filterBackgroundJobs(jobs: JobData[]): JobData[] {
  return jobs.filter(job => !job.blocking);
}
