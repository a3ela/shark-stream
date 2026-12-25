export interface CatalogEntry {
  _id: string;
  name: string;
  url: string;
  category: { _id: string } | string | null;
  ads?: "none" | "low" | "high";
  quality?: string;
  tags?: string[];
}

export interface PublicSite extends CatalogEntry {
  category: { _id: string; name: string; slug: string } | string | null;
  logoUrl: string;
  verified: boolean;
  requiresLogin?: boolean;
}

export const CATALOG_PAGE_SIZE = 24;

export interface CatalogPage {
  sites: PublicSite[];
  total: number;
  page: number;
  totalPages: number;
}

export interface CatalogQuery {
  page: number;
  category: string;
  search: string;
  favorites: string[];
}

export function cacheableCatalogPage(query: CatalogQuery): number | null {
  const page = Math.max(1, Math.floor(query.page) || 1);
  if (query.search.trim() || query.category === "favorites" || page > 20) return null;
  return page;
}

export function normalizeCatalogPage(page: number, total: number) {
  const totalPages = Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE));
  const safePage = Number.isFinite(page) ? Math.floor(page) : 1;
  return { page: Math.min(totalPages, Math.max(1, safePage)), totalPages };
}

export function escapeSearch(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function categoryId(category: CatalogEntry["category"]): string | null {
  if (category === null) return null;
  return typeof category === "string" ? category : category._id;
}

export function filterCatalog<T extends CatalogEntry>(
  sites: T[],
  selectedCategory: string,
  search: string,
  favorites: string[],
): T[] {
  let result = sites;
  if (selectedCategory === "favorites") {
    const favoriteIds = new Set(favorites);
    result = result.filter((site) => favoriteIds.has(site._id));
  } else if (selectedCategory !== "all") {
    result = result.filter((site) => categoryId(site.category) === selectedCategory);
  }

  const query = search.trim().toLowerCase();
  if (!query) return result;
  return result.filter((site) =>
    site.name.toLowerCase().includes(query) ||
    site.url.toLowerCase().includes(query) ||
    site.quality?.toLowerCase().includes(query) ||
    site.tags?.some((tag) => tag.toLowerCase().includes(query)) ||
    (query === "no ads" && site.ads === "none")
  );
}

export function countByCategory(sites: Pick<CatalogEntry, "category">[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const site of sites) {
    const id = categoryId(site.category);
    if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

export function toggleFavorite(favorites: string[], id: string): string[] {
  return favorites.includes(id)
    ? favorites.filter((favorite) => favorite !== id)
    : [...favorites, id];
}

export function parseFavorites(saved: string | null): string[] {
  if (!saved) return [];
  try {
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
