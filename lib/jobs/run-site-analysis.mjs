import { randomUUID } from "node:crypto";
import {
  ANALYSIS_TIMEOUT_MS,
  LEASE_MS,
  MAX_ATTEMPTS,
  claimFilter,
  failureUpdate,
} from "./site-analysis-state.mjs";

class AnalysisTimeout extends Error {}

async function withTimeout(work) {
  let timer;
  try {
    return await Promise.race([
      work,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new AnalysisTimeout()), ANALYSIS_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function runNextAnalysis(requests, categories, analyze) {
  const now = new Date();
  await requests.updateMany(
    {
      "aiJob.status": "running",
      "aiJob.leaseUntil": { $lte: now },
      "aiJob.attempts": { $gte: MAX_ATTEMPTS },
    },
    {
      $set: { "aiJob.status": "failed", "aiJob.lastError": "Worker interrupted on final attempt." },
      $unset: { "aiJob.leaseUntil": "", "aiJob.leaseToken": "" },
    },
  );

  const token = randomUUID();
  const request = await requests.findOneAndUpdate(
    claimFilter(now),
    {
      $set: {
        "aiJob.status": "running",
        "aiJob.leaseUntil": new Date(now.getTime() + LEASE_MS),
        "aiJob.leaseToken": token,
      },
      $inc: { "aiJob.attempts": 1 },
    },
    { sort: { "aiJob.nextRunAt": 1 }, returnDocument: "after" },
  );
  if (!request) return null;

  // Only the worker holding the current lease may save its result.
  const lease = { _id: request._id, "aiJob.leaseToken": token, "aiJob.status": "running" };
  const id = String(request._id);
  const attempts = request.aiJob.attempts;
  try {
    const work = (async () => {
      const available = await categories.find({}, { projection: { name: 1 } }).toArray();
      return analyze(request.url, available.map((category) => ({
        _id: String(category._id), name: category.name,
      })));
    })();
    const result = await withTimeout(work);
    const saved = await requests.updateOne(lease, {
      $set: {
        aiRecommendation: result.statusRecommendation,
        aiReason: result.recommendationReason,
        aiMetadata: {
          ads: result.ads,
          quality: result.quality,
          tags: result.tags,
          requiresLogin: result.requiresLogin,
          categorySuggestion: result.categorySuggestion,
        },
        "aiJob.status": "completed",
        "aiJob.completedAt": new Date(),
      },
      $unset: { "aiJob.leaseUntil": "", "aiJob.leaseToken": "", "aiJob.lastError": "" },
    });
    return { id, attempts, status: saved.matchedCount ? "completed" : "lease-lost" };
  } catch (error) {
    const saved = await requests.updateOne(lease, failureUpdate(attempts, new Date()));
    return {
      id,
      attempts,
      status: saved.matchedCount ? (attempts >= MAX_ATTEMPTS ? "failed" : "retry") : "lease-lost",
      restart: error instanceof AnalysisTimeout,
    };
  }
}
