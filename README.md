# Shark Stream

Shark Stream is a searchable streaming-site directory built with Next.js, React, TypeScript, and MongoDB. It includes a public directory, favorites, AI-assisted recommendations, site requests, and an admin dashboard.

## Local development

Use Node.js 22.18 or newer and npm.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Configure the application environment before starting. MongoDB access uses `MONGODB_URL`, and AI features use `GEMINI_API_KEY`. Image uploads use the Cloudinary environment variables configured in `lib/actions/upload.ts`. The public site URL can be set with `NEXT_PUBLIC_SITE_URL`.

Run the analysis worker in a second terminal to process new site requests.

```bash
npm run worker:analysis
```

The worker loads `.env` when present. It retries failed jobs up to three times and recovers expired worker leases. Existing requests without jobs can be analyzed from the dashboard.

## Project layout

| Directory | Purpose |
| --- | --- |
| `app/` | Public, sign-in, dashboard, and API routes |
| `components/` | Directory cards, navigation, dialogs, chat, and admin UI |
| `lib/actions/admin/` | Admin and submission actions by feature |
| `lib/models/` | Mongoose schemas |
| `lib/jobs/` | Analysis job state and execution |
| `providers/` | Theme and browser preference handling |
| `scripts/` | Worker and database maintenance commands |
| `tests/` | Node.js unit tests |

## Catalog and recommendations

The directory loads 24 sites per page. Public pages, categories, and counts use a five-minute cache revalidation interval. Dashboard changes invalidate the catalog cache. Searches and favorites query MongoDB directly.

AI chat retrieves up to 80 candidates and sends at most 12 ranked candidates to Gemini. The retrieval uses catalog metadata and keyword matching. Substring searches can still require collection scans.

## Database indexes

```bash
npm run db:indexes
npm run db:indexes -- --check
npm run db:indexes -- --explain
npm run db:indexes -- --apply
```

The first command prints the plan without connecting. `--check` compares indexes, and `--explain` reports query-planner stages. `--apply` creates missing indexes without dropping existing ones. Run the migration against the intended database before production deployment. Index creation consumes database resources, so schedule it appropriately.

Production connections disable automatic index creation. The category slug index requires unique values.

## Verification

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

For environments where Turbopack cannot create Windows junctions, use `npx next build --webpack`. Tests cover catalog helpers, recommendation ranking, preferences, and simulated analysis jobs. Verify live database queries, worker processing, keyboard navigation, and browser hydration in staging.

After a production build, run `npm run measure:build` to report uncompressed HTML and initial JavaScript file sizes for representative prerendered pages.

## Deployment

Deploy the web application and a supervised analysis worker with access to the same database and application environment. A serverless web deployment needs a separate worker service. Configure automatic worker restart and monitor its structured job events.

For multiple web instances, configure a shared Next.js cache handler when immediate catalog invalidation must propagate across instances. Direct database edits rely on time-based revalidation.
