import { MongoClient } from "mongodb";
import { databaseIndexes } from "../lib/db-indexes.mjs";

const flags = new Set(process.argv.slice(2));
const apply = flags.has("--apply");
const check = flags.has("--check");
const explain = flags.has("--explain");

function matches(existing, spec) {
  return JSON.stringify(existing.key) === JSON.stringify(spec.key) &&
    Boolean(existing.unique) === Boolean(spec.unique) &&
    !existing.sparse && !existing.partialFilterExpression;
}

if (!apply && !check && !explain) {
  console.log("Index plan (no database changes):");
  console.log(JSON.stringify(databaseIndexes, null, 2));
  console.log("Use --check to compare, --explain to inspect plans, or --apply to create missing indexes.");
  process.exit(0);
}

if (!process.env.MONGODB_URL) {
  console.error("MONGODB_URL is required.");
  process.exit(1);
}

const client = new MongoClient(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 10_000 });
try {
  await client.connect();
  const db = client.db();
  if (check || apply) {
    for (const [name, specs] of Object.entries(databaseIndexes)) {
      const collection = db.collection(name);
      let existing;
      try {
        existing = await collection.listIndexes().toArray();
      } catch (error) {
        if (error.code !== 26) throw error;
        existing = [];
      }
      for (const spec of specs) {
        if (existing.some((index) => matches(index, spec))) {
          console.log(JSON.stringify({ collection: name, index: spec.key, status: "present" }));
        } else if (apply) {
          await collection.createIndex(spec.key, spec.unique ? { unique: true } : {});
          console.log(JSON.stringify({ collection: name, index: spec.key, status: "created" }));
        } else {
          console.log(JSON.stringify({ collection: name, index: spec.key, status: "missing" }));
          process.exitCode = 1;
        }
      }
    }
  }
  if (explain) {
    const sites = db.collection("sites");
    const sample = await sites.findOne({}, { projection: { category: 1 } });
    const queries = [
      ["catalog", sites, {}, { createdAt: -1, _id: -1 }, 24],
      ...(sample?.category ? [["category", sites, { category: sample.category }, { createdAt: -1, _id: -1 }, 24]] : []),
      ["pending-requests", db.collection("siterequests"), { status: "pending" }, { createdAt: -1, _id: -1 }, 10],
      ["queued-jobs", db.collection("siterequests"), { "aiJob.status": "queued", "aiJob.nextRunAt": { $lte: new Date() } }, { "aiJob.nextRunAt": 1 }, 1],
    ];
    for (const [name, collection, filter, sort, limit] of queries) {
      const plan = await collection.find(filter).sort(sort).limit(limit).explain("queryPlanner");
      const winning = plan.queryPlanner?.winningPlan;
      const stages = [];
      function visit(node) {
        if (!node || typeof node !== "object") return;
        if (typeof node.stage === "string") stages.push(node.indexName ? `${node.stage} (${node.indexName})` : node.stage);
        for (const value of Object.values(node)) visit(value);
      }
      visit(winning);
      console.log(JSON.stringify({ query: name, stages }));
    }
  }
} catch (error) {
  console.error("Database index operation failed:", error.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
