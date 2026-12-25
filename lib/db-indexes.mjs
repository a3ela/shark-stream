/** @type {Record<string, Array<{ key: Record<string, 1 | -1>, unique?: boolean }>>} */
export const databaseIndexes = {
  sites: [
    { key: { createdAt: -1, _id: -1 } },
    { key: { category: 1, createdAt: -1, _id: -1 } },
    { key: { url: 1 } },
  ],
  categories: [
    { key: { slug: 1 }, unique: true },
    { key: { order: 1, name: 1 } },
  ],
  siterequests: [
    { key: { status: 1, createdAt: -1, _id: -1 } },
    { key: { createdAt: -1, _id: -1 } },
    { key: { categoryId: 1 } },
    { key: { "aiJob.status": 1, "aiJob.nextRunAt": 1 } },
    { key: { "aiJob.status": 1, "aiJob.leaseUntil": 1 } },
  ],
  user: [
    { key: { createdAt: -1, _id: -1 } },
    { key: { role: 1, createdAt: -1, _id: -1 } },
  ],
};
