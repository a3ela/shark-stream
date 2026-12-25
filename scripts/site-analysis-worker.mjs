import { MongoClient } from "mongodb";
import { analyzeSiteWithGemini } from "../lib/ai.ts";
import { runNextAnalysis } from "../lib/jobs/run-site-analysis.mjs";

const uri = process.env.MONGODB_URL;
if (!uri || !process.env.GEMINI_API_KEY) {
  console.error("MONGODB_URL and GEMINI_API_KEY are required for the analysis worker.");
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => { stopping = true; });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  await client.connect();
  const db = client.db();
  const requests = db.collection("siterequests");
  const categories = db.collection("categories");
  console.log(JSON.stringify({ event: "analysis-worker-started" }));
  while (!stopping) {
    try {
      const result = await runNextAnalysis(requests, categories, analyzeSiteWithGemini);
      if (result) {
        console.log(JSON.stringify({ event: "analysis-job", ...result }));
        if (result.restart) {
          // The timed-out operation may still be running. A supervisor can restart the worker.
          process.exitCode = 1;
          break;
        }
      } else {
        await sleep(2_000);
      }
    } catch {
      console.error(JSON.stringify({ event: "analysis-worker-error" }));
      await sleep(5_000);
    }
  }
} catch {
  console.error(JSON.stringify({ event: "analysis-worker-start-failed" }));
  process.exitCode = 1;
} finally {
  await client.close();
}
if (process.exitCode === 1) process.exit(1);
