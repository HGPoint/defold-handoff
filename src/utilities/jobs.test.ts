import { addJob, applyJobProgress, createJob, createJobStepUpdate, filterBackgroundJobs, filterBlockingJobs, findConflictingJob, formatJobConflictMessage, formatJobProgress, isJobListBlocking, removeJob, replaceJob, resolveJobProgressRatio, shouldPublishJobProgress } from "utilities/jobs";
import { describe, expect, it } from "vitest";

const EXPORT: JobDefinition = { label: "Exporting GUI", blocking: true };
const SCAN: JobDefinition = { label: "Scanning page", blocking: false };

describe("job list", () => {
  it("should create a job without progress", () => {
    const job = createJob("plugin-1", EXPORT);
    expect(job).toEqual({ id: "plugin-1", label: "Exporting GUI", blocking: true, progress: null, step: null });
  });

  it("should add, replace and remove jobs by id", () => {
    const first = createJob("a", SCAN);
    const second = createJob("b", EXPORT);
    const jobs = addJob([ first ], second);
    const renamed = { ...second, step: "Packing" };
    const replaced = replaceJob(jobs, renamed);
    const removed = removeJob(replaced, "a");
    expect(replaced).toEqual([ first, renamed ]);
    expect(removed).toEqual([ renamed ]);
  });

  it("should be blocking only while a blocking job runs", () => {
    const scan = createJob("a", SCAN);
    const exportJob = createJob("b", EXPORT);
    expect(isJobListBlocking([ scan ])).toBe(false);
    expect(isJobListBlocking([ scan, exportJob ])).toBe(true);
    expect(filterBlockingJobs([ scan, exportJob ])).toEqual([ exportJob ]);
    expect(filterBackgroundJobs([ scan, exportJob ])).toEqual([ scan ]);
  });
});

describe("job conflicts", () => {
  it("should let a background job start next to another background job", () => {
    const scan = createJob("a", SCAN);
    expect(findConflictingJob([ scan ], SCAN)).toBeNull();
  });

  it("should keep a blocking job from starting while any job runs", () => {
    const scan = createJob("a", SCAN);
    expect(findConflictingJob([ scan ], EXPORT)).toBe(scan);
    expect(findConflictingJob([], EXPORT)).toBeNull();
  });

  it("should keep any job from starting while a blocking job runs", () => {
    const scan = createJob("a", SCAN);
    const exportJob = createJob("b", EXPORT);
    expect(findConflictingJob([ scan, exportJob ], SCAN)).toBe(exportJob);
    expect(formatJobConflictMessage(exportJob)).toBe("Wait for \"Exporting GUI\" to finish");
  });
});

describe("job progress", () => {
  it("should clamp progress and keep the step when none is reported", () => {
    const job = { ...createJob("a", SCAN), step: "Scanning layers" };
    const updated = applyJobProgress(job, { completed: 12, total: 10 });
    expect(updated.progress).toEqual({ completed: 10, total: 10 });
    expect(updated.step).toBe("Scanning layers");
  });

  it("should treat a zero total as unknown progress", () => {
    const job = createJob("a", SCAN);
    const updated = applyJobProgress(job, { completed: 0, total: 0, step: "Checking overrides" });
    expect(updated.progress).toBeNull();
    expect(resolveJobProgressRatio(updated)).toBeNull();
    expect(formatJobProgress(updated)).toBe("");
  });

  it("should format and measure known progress", () => {
    const job = applyJobProgress(createJob("a", SCAN), { completed: 3, total: 12 });
    expect(resolveJobProgressRatio(job)).toBe(0.25);
    expect(formatJobProgress(job)).toBe("3 / 12");
  });

  it("should count the stages before the current one as completed", () => {
    const steps = [ "Exporting GUI", "Exporting game collections", "Exporting atlases" ];
    expect(createJobStepUpdate(steps, "Exporting game collections")).toEqual({ completed: 1, total: 3, step: "Exporting game collections" });
  });

  it("should publish step changes, visible moves and the finish only", () => {
    const job = applyJobProgress(createJob("a", SCAN), { completed: 0, total: 1000 });
    const tiny = applyJobProgress(job, { completed: 5, total: 1000 });
    const visible = applyJobProgress(job, { completed: 10, total: 1000 });
    const stepped = applyJobProgress(job, { completed: 0, total: 1000, step: "Next" });
    const almost = applyJobProgress(job, { completed: 995, total: 1000 });
    const finished = applyJobProgress(job, { completed: 1000, total: 1000 });
    expect(shouldPublishJobProgress(job, tiny, 100)).toBe(false);
    expect(shouldPublishJobProgress(job, visible, 100)).toBe(true);
    expect(shouldPublishJobProgress(job, stepped, 0)).toBe(true);
    expect(shouldPublishJobProgress(almost, finished, 0)).toBe(true);
  });

  it("should hold back visible moves that come too soon after the last publish", () => {
    const job = applyJobProgress(createJob("a", SCAN), { completed: 0, total: 100 });
    const moved = applyJobProgress(job, { completed: 50, total: 100 });
    expect(shouldPublishJobProgress(job, moved, 99)).toBe(false);
    expect(shouldPublishJobProgress(job, moved, 100)).toBe(true);
  });
});
