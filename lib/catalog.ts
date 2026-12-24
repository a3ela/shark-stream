export interface CatalogEntry {
  _id: string;
  name: string;
  url: string;
  category: { _id: string } | string | null;
  ads?: "none" | "low" | "high";
  quality?: string;
  tags?: string[];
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
