export const MAX_ATTEMPTS = 3;
export const LEASE_MS = 120_000;
export const ANALYSIS_TIMEOUT_MS = 90_000;

export function queuedAnalysis(now = new Date()) {
  return { status: "queued", attempts: 0, nextRunAt: now };
}

export function claimFilter(now) {
  return {
    "aiJob.attempts": { $lt: MAX_ATTEMPTS },
    $or: [
      { "aiJob.status": "queued", "aiJob.nextRunAt": { $lte: now } },
      { "aiJob.status": "running", "aiJob.leaseUntil": { $lte: now } },
    ],
  };
}

export function failureUpdate(attempts, now) {
  const exhausted = attempts >= MAX_ATTEMPTS;
  return {
    $set: exhausted
      ? { "aiJob.status": "failed", "aiJob.lastError": "Analysis failed after maximum attempts." }
      : {
          "aiJob.status": "queued",
          "aiJob.nextRunAt": new Date(now.getTime() + 10_000 * 3 ** (attempts - 1)),
          "aiJob.lastError": "Analysis failed; retry scheduled.",
        },
    $unset: { "aiJob.leaseUntil": "", "aiJob.leaseToken": "" },
  };
}
