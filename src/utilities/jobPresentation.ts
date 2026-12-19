/**
 * Plugin-side wait for the UI to paint a published job list.
 * @packageDocumentation
 */

/**
 * Creates a tracker that resolves waits when the UI confirms a job list revision, or after a timeout, so a hidden or busy UI never stalls a job.
 * @param timeout - Longest wait in milliseconds.
 * @returns Presentation tracker.
 */
export function createJobPresentationTracker(timeout: number): JobPresentationTracker {
  const pendingWaits = new Map<number, () => void>();
  let presentedRevision = 0;

  function waitFor(revision: number): Promise<void> {
    if (revision <= presentedRevision) {
      return Promise.resolve();
    }
    return new Promise(resolve => {
      const timer = setTimeout(finish, timeout);
      function finish(): void {
        clearTimeout(timer);
        pendingWaits.delete(revision);
        resolve();
      }
      pendingWaits.set(revision, finish);
    });
  }

  function onPresented(revision: number): void {
    presentedRevision = Math.max(presentedRevision, revision);
    const presentedWaits = [ ...pendingWaits ].filter(([ waitRevision ]) => waitRevision <= revision);
    presentedWaits.forEach(([ , finish ]) => { finish(); });
  }

  return { waitFor, onPresented };
}
