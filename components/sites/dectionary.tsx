"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import CategorySidebar from "./category-sidebar";
import SearchBar from "./search-bar";
import SiteCard from "./site-card";
import WarnBar from "../warnbar";
import { CATALOG_PAGE_SIZE, parseFavorites, toggleFavorite as toggleCatalogFavorite, type CatalogPage, type CatalogQuery } from "@/lib/catalog";
import { getCatalogPage } from "@/lib/actions/sites";
import { readPreference, usePreference, writePreference } from "@/providers/preferences-store";

interface Category {
  _id: string;
  name: string;
  slug: string;
  icon: string;
}

interface DectionaryProps {
  initialCatalog: CatalogPage;
  categories: Category[];
  categoryCounts: Record<string, number>;
}

const noFavorites: string[] = [];

export default function Dectionary({
  initialCatalog,
  categories = [],
  categoryCounts,
}: DectionaryProps) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(() => ({
    catalog: initialCatalog,
    key: JSON.stringify({ page: 1, category: "all", search: "", favorites: [] }),
  }));
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const savedFavorites = usePreference("sharkstream-favorites", "[]");
  const favorites = useMemo(() => parseFavorites(savedFavorites), [savedFavorites]);

  const toggleFavorite = useCallback((id: string) => {
    const previous = parseFavorites(readPreference("sharkstream-favorites", "[]"));
    writePreference("sharkstream-favorites", JSON.stringify(toggleCatalogFavorite(previous, id)));
  }, []);

  const queryFavorites = selectedCategory === "favorites" ? favorites : noFavorites;
  const query = useMemo<CatalogQuery>(() => ({
    page, category: selectedCategory, search: searchQuery.trim(), favorites: queryFavorites,
  }), [page, selectedCategory, searchQuery, queryFavorites]);
  const queryKey = JSON.stringify(query);
  const loading = result.key !== queryKey && error?.key !== queryKey;

  useEffect(() => {
    if (result.key === queryKey) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void getCatalogPage(query).then((catalog) => {
        if (!active) return;
        setResult({ catalog, key: JSON.stringify({ ...query, page: catalog.page }) });
        setPage(catalog.page);
        setError(null);
      }).catch(() => {
        if (active) setError({ key: queryKey, message: "Could not load the directory. Please try again." });
      });
    }, query.search ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, queryKey, result.key, retry]);

  function selectCategory(category: string) {
    setSelectedCategory(category);
    setPage(1);
  }

  function updateSearch(search: string) {
    setSearchQuery(search);
    setPage(1);
  }

  const sectionLabel = useMemo(() => {
    if (selectedCategory === "all") return "All";
    if (selectedCategory === "favorites") return "Favorites";
    const cat = categories.find((c) => c._id === selectedCategory);
    return cat?.name ?? "All";
  }, [selectedCategory, categories]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 md:px-6" id="explore">
      <div className="flex flex-col lg:flex-row lg:gap-10">
        {/* Sidebar */}
        <aside className="mb-6 lg:mb-0">
          <CategorySidebar
            categories={categories}
            categoryCounts={categoryCounts}
            totalCount={initialCatalog.total}
            selectedCategory={selectedCategory}
            onSelect={selectCategory}
          />
        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-(--text-secondary) mb-2">
                The Index / {sectionLabel}
              </p>
              <h2 className="font-heading text-4xl font-extrabold text-(--text-primary) mb-4">
                Take your pick
              </h2>
              <p className="text-sm text-(--text-secondary)">
                {loading ? "Loading results…" : `${result.catalog.total} results ready to explore`}
              </p>
            </div>
            <SearchBar value={searchQuery} onChange={updateSearch} />
          </div>
    <WarnBar />
          {/* Card grid */}
          {loading ? (
            <p role="status" className="py-12 text-sm text-(--text-secondary)">Loading directory…</p>
          ) : error?.key === queryKey ? (
            <div role="alert" className="py-12 text-sm text-(--text-secondary)">
              <p>{error.message}</p>
              <button type="button" className="mt-3 underline" onClick={() => { setError(null); setRetry((n) => n + 1); }}>
                Retry
              </button>
            </div>
          ) : result.catalog.sites.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {result.catalog.sites.map((site, i) => (
                <SiteCard
                  key={site._id}
                  site={site}
                  index={(result.catalog.page - 1) * CATALOG_PAGE_SIZE + i}
                  isFavorite={favorites.includes(site._id)}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-(--border-color) bg-(--bg-glass) py-16 text-center">
              <p className="text-lg font-semibold text-(--text-primary) mb-1">
                No sites found
              </p>
              <p className="text-sm text-(--text-secondary)">
                Try a different search or category.
              </p>
            </div>
          )}
          {!loading && error?.key !== queryKey && result.catalog.totalPages > 1 && (
            <nav aria-label="Directory pages" className="mt-6 flex items-center justify-between gap-3 text-sm">
              <button type="button" disabled={result.catalog.page <= 1} onClick={() => setPage(result.catalog.page - 1)}
                className="rounded border border-(--border-color) px-4 py-2 disabled:opacity-40">
                Previous
              </button>
              <span aria-live="polite">Page {result.catalog.page} of {result.catalog.totalPages}</span>
              <button type="button" disabled={result.catalog.page >= result.catalog.totalPages} onClick={() => setPage(result.catalog.page + 1)}
                className="rounded border border-(--border-color) px-4 py-2 disabled:opacity-40">
                Next
              </button>
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}
