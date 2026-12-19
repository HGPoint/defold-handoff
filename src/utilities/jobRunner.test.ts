import { createJobRunner } from "utilities/jobRunner";
import { describe, expect, it } from "vitest";

const EXPORT: JobDefinition = { label: "Exporting GUI", blocking: true };
const SCAN: JobDefinition = { label: "Scanning page", blocking: false };

function createRecordingRunner(now: () => number = () => 0) {
  const published: JobData[][] = [];
  const publish = async (jobs: JobData[]) => { published.push(jobs); };
  const runner = createJobRunner({ idPrefix: "test", publish, now });
  return { runner, published };
}

function createDeferred() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>(resolvePromise => { resolve = resolvePromise; });
  return { promise, resolve };
}

describe("job runner", () => {
  it("should publish a job while it runs and return the task's result", async () => {
    const { runner, published } = createRecordingRunner();
    const result = await runner.run(SCAN, async () => 42);
    expect(result).toBe(42);
    expect(published).toEqual([ [ { id: "test-1", label: "Scanning page", blocking: false, progress: null, step: null } ], [] ]);
  });

  it("should start the task only once the job is presented", async () => {
    const presentation = createDeferred();
    const events: string[] = [];
    const publish = (jobs: JobData[]) => {
      events.push(`published ${jobs.length}`);
      return jobs.length ? presentation.promise : Promise.resolve();
    };
    const runner = createJobRunner({ idPrefix: "test", publish });
    const running = runner.run(EXPORT, async () => { events.push("task"); });
    await Promise.resolve();
    expect(events).toEqual([ "published 1" ]);
    presentation.resolve();
    await running;
    expect(events).toEqual([ "published 1", "task", "published 0" ]);
  });

  it("should return the result only once the finished job is gone from the screen", async () => {
    const removal = createDeferred();
    const publish = (jobs: JobData[]) => jobs.length ? Promise.resolve() : removal.promise;
    const runner = createJobRunner({ idPrefix: "test", publish });
    let isReturned = false;
    const running = runner.run(SCAN, async () => 1).then(() => { isReturned = true; });
    await new Promise(resolve => { setTimeout(resolve, 0); });
    expect(isReturned).toBe(false);
    removal.resolve();
    await running;
    expect(isReturned).toBe(true);
  });

  it("should remove a failed job and pass the error on", async () => {
    const { runner, published } = createRecordingRunner();
    const failing = runner.run(SCAN, async () => { throw new Error("Broken"); });
    await expect(failing).rejects.toThrow("Broken");
    expect(published.at(-1)).toEqual([]);
  });

  it("should block only while a blocking job runs", async () => {
    const { runner } = createRecordingRunner();
    const deferred = createDeferred();
    const running = runner.run(EXPORT, () => deferred.promise);
    expect(runner.isBlocked()).toBe(true);
    deferred.resolve();
    await running;
    expect(runner.isBlocked()).toBe(false);
  });

  it("should refuse a job while a blocking job runs", async () => {
    const { runner } = createRecordingRunner();
    const deferred = createDeferred();
    const running = runner.run(EXPORT, () => deferred.promise);
    const refused = runner.run(SCAN, async () => 1);
    await expect(refused).rejects.toThrow("Wait for \"Exporting GUI\" to finish");
    deferred.resolve();
    await running;
  });

  it("should publish reported progress only when it visibly changes and enough time passed", async () => {
    let time = 0;
    const { runner, published } = createRecordingRunner(() => time);
    await runner.run(SCAN, async reportProgress => {
      for (let completed = 1; completed <= 1000; completed += 1) {
        time += 10;
        await reportProgress({ completed, total: 1000, step: "Scanning layers" });
      }
    });
    const progressUpdates = published.slice(1, -1);
    const [ lastUpdate ] = progressUpdates.at(-1) ?? [];
    expect(progressUpdates.length).toBeLessThanOrEqual(101);
    expect(progressUpdates.length).toBeGreaterThan(50);
    expect(lastUpdate?.progress).toEqual({ completed: 1000, total: 1000 });
  });
});
