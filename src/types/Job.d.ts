/**
 * Job types: long-running tasks shown in the UI.
 * @packageDocumentation
 */

/**
 * What a job is and whether it blocks the UI while it runs.
 */
type JobDefinition = {
  label: string,
  blocking: boolean,
}

/**
 * Completed and total work units of a job.
 */
type JobProgressData = {
  completed: number,
  total: number,
}

/**
 * Running job.
 */
type JobData = JobDefinition & {
  id: string,
  progress: WithNull<JobProgressData>,
  step: WithNull<string>,
}

/**
 * Progress a task reports; `step` names the current stage.
 */
type JobProgressUpdate = JobProgressData & {
  step?: string,
}

/**
 * Callback a task reports its progress through; await it so a shown update gets painted before the work goes on.
 */
type JobProgressReporter = (update: JobProgressUpdate) => Promise<void>

/**
 * Async work run as a job.
 */
type JobTask<TResult> = (reportProgress: JobProgressReporter) => Promise<TResult>

/**
 * Options of a job runner: `publish` resolves once the jobs are on screen; `now` defaults to `Date.now`.
 */
type JobRunnerOptions = {
  idPrefix: string,
  publish: (jobs: JobData[]) => Promise<void>,
  now?: () => number,
}

/**
 * Runs tasks as jobs and publishes the running jobs on every change.
 */
type JobRunner = {
  run: <TResult>(definition: JobDefinition, task: JobTask<TResult>) => Promise<TResult>,
  isBlocked: () => boolean,
}

/**
 * Callback a task with fixed stages reports its current stage through.
 */
type JobStepReporter = (step: string) => Promise<void>

/**
 * Waits for the UI to confirm it painted a published job list.
 */
type JobPresentationTracker = {
  waitFor: (revision: number) => Promise<void>,
  onPresented: (revision: number) => void,
}
