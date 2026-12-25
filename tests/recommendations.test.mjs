import test from "node:test";
import assert from "node:assert/strict";
import { recommendationIntent, scoreRecommendation } from "../lib/recommendations.ts";
import { databaseIndexes } from "../lib/db-indexes.mjs";

test("recommendations recognize categories, preferences and follow-ups", () => {
  const intent = recommendationIntent("Any with no ads?", [
    { role: "user", text: "Recommend anime sites" },
    { role: "model", text: "Here are some options." },
  ]);
  assert.equal(intent.noAds, true);
  assert.ok(intent.context.includes("anime"));
  const anime = { name: "Anime House", url: "https://anime.example", category: { name: "Anime" }, ads: "none" };
  const sports = { name: "Sports House", url: "https://sports.example", category: { name: "Sports" }, ads: "high" };
  assert.ok(scoreRecommendation(anime, intent) > scoreRecommendation(sports, intent));
});

test("movie and sports synonyms are included in retrieval terms", () => {
  assert.ok(recommendationIntent("film sites", []).current.includes("movies"));
  assert.ok(recommendationIntent("football streams", []).current.includes("soccer"));
});

test("index definitions include ordered catalog and job lookup indexes", () => {
  assert.ok(databaseIndexes.sites.some(({ key }) => key.createdAt === -1 && key._id === -1));
  assert.ok(databaseIndexes.siterequests.some(({ key }) => key["aiJob.status"] && key["aiJob.leaseUntil"]));
  assert.ok(databaseIndexes.categories.some(({ key, unique }) => key.slug && unique));
});
