import { unstable_cache } from "next/cache";
import connectDB from "@/lib/db";
import Site from "@/lib/models/sites";
import Category from "@/lib/models/categories";
import {
  CATALOG_PAGE_SIZE,
  cacheableCatalogPage,
  escapeSearch,
  normalizeCatalogPage,
  type CatalogPage,
  type CatalogQuery,
} from "@/lib/catalog";

export const CATALOG_CACHE_TAG = "public-catalog";
const cacheOptions = { tags: [CATALOG_CACHE_TAG], revalidate: 300 };
const objectIdPattern = /^[a-f\d]{24}$/i;

async function readCatalogPage(query: CatalogQuery): Promise<CatalogPage> {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (query.category === "favorites") {
    filter._id = { $in: query.favorites.filter((id) => objectIdPattern.test(id)) };
  } else if (query.category !== "all") {
    if (!objectIdPattern.test(query.category)) {
      return { sites: [], total: 0, ...normalizeCatalogPage(1, 0) };
    }
    filter.category = query.category;
  }

  const search = query.search.trim().slice(0, 120);
  if (search) {
    const pattern = new RegExp(escapeSearch(search), "i");
    const matches: Record<string, unknown>[] = [
      { name: pattern }, { url: pattern }, { quality: pattern }, { tags: pattern },
    ];
    if (search.toLowerCase() === "no ads") matches.push({ ads: "none" });
    filter.$or = matches;
  }

  const total = await Site.countDocuments(filter);
  const pagination = normalizeCatalogPage(query.page, total);
  const sites = await Site.find(filter)
    .select("name url logoUrl verified category ads quality tags requiresLogin")
    .populate("category", "name slug")
    .sort({ createdAt: -1, _id: -1 })
    .skip((pagination.page - 1) * CATALOG_PAGE_SIZE)
    .limit(CATALOG_PAGE_SIZE)
    .lean();
  return { sites: JSON.parse(JSON.stringify(sites)), total, ...pagination };
}

export const readCategories = unstable_cache(async () => {
  await connectDB();
  const categories = await Category.find().sort({ order: 1, name: 1 }).lean();
  return JSON.parse(JSON.stringify(categories)) as {
    _id: string; name: string; slug: string; icon: string;
    description: string; showEmpty: boolean; order: number;
  }[];
}, ["public-categories-v1"], cacheOptions);

export const readCategoryCounts = unstable_cache(async (): Promise<Record<string, number>> => {
  await connectDB();
  const counts: { _id: unknown; count: number }[] = await Site.aggregate([
    { $group: { _id: "$category", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(
    counts.filter((entry) => entry._id !== null).map((entry) => [String(entry._id), entry.count]),
  );
}, ["public-category-counts-v1"], cacheOptions);

const readCachedPage = unstable_cache(
  async (page: number, category: string) => readCatalogPage({
    page, category, search: "", favorites: [],
  }),
  ["public-catalog-page-v1"],
  cacheOptions,
);

export async function readPublicCatalog(query: CatalogQuery): Promise<CatalogPage> {
  // Keep free-text searches and personal favorite selections out of the shared cache.
  const page = cacheableCatalogPage(query);
  if (page === null) {
    return readCatalogPage(query);
  }
  if (query.category !== "all") {
    const categories = await readCategories();
    if (!categories.some((category) => category._id === query.category)) {
      return { sites: [], total: 0, ...normalizeCatalogPage(1, 0) };
    }
  }
  return readCachedPage(page, query.category);
}
