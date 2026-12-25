import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_ATTEMPTS, claimFilter, failureUpdate, queuedAnalysis,
} from "../lib/jobs/site-analysis-state.mjs";
import { runNextAnalysis } from "../lib/jobs/run-site-analysis.mjs";

test("new jobs are immediately eligible and retries are delayed", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  assert.deepEqual(queuedAnalysis(now), { status: "queued", attempts: 0, nextRunAt: now });
  assert.equal(claimFilter(now)["aiJob.attempts"].$lt, MAX_ATTEMPTS);
  assert.equal(failureUpdate(1, now).$set["aiJob.nextRunAt"].getTime() - now.getTime(), 10_000);
  assert.equal(failureUpdate(2, now).$set["aiJob.nextRunAt"].getTime() - now.getTime(), 30_000);
  assert.equal(failureUpdate(3, now).$set["aiJob.status"], "failed");
});

function fakeRequests(attempts = 1, matchedCount = 1) {
  const updates = [];
  return {
    updates,
    async updateMany() {},
    async findOneAndUpdate(filter, update) {
      assert.equal(filter["aiJob.attempts"].$lt, MAX_ATTEMPTS);
      assert.equal(update.$inc["aiJob.attempts"], 1);
      return { _id: "request-1", url: "https://example.com", aiJob: { attempts } };
    },
    async updateOne(filter, update) {
      updates.push({ filter, update });
      return { matchedCount };
    },
  };
}
const categories = { find: () => ({ toArray: async () => [{ _id: "cat", name: "Movies" }] }) };

test("successful analysis saves metadata only under the current lease", async () => {
  const requests = fakeRequests();
  const result = await runNextAnalysis(requests, categories, async (url, cats) => {
    assert.equal(url, "https://example.com");
    assert.equal(cats[0].name, "Movies");
    return {
      statusRecommendation: "approved", recommendationReason: "Example",
      ads: "low", quality: "HD", tags: ["Movies"], requiresLogin: false,
      categorySuggestion: "Movies",
    };
  });
  assert.equal(result.status, "completed");
  assert.ok(requests.updates[0].filter["aiJob.leaseToken"]);
  assert.equal(requests.updates[0].update.$set["aiJob.status"], "completed");
});

test("failed analysis retries and eventually stops", async () => {
  for (const [attempts, status] of [[1, "retry"], [3, "failed"]]) {
    const requests = fakeRequests(attempts);
    const result = await runNextAnalysis(requests, categories, async () => { throw new Error("unavailable"); });
    assert.equal(result.status, status);
    assert.ok(requests.updates[0].update.$unset["aiJob.leaseToken"] !== undefined);
  }
});

test("a worker cannot overwrite a job after losing its lease", async () => {
  const requests = fakeRequests(1, 0);
  const result = await runNextAnalysis(requests, categories, async () => ({}));
  assert.equal(result.status, "lease-lost");
});
