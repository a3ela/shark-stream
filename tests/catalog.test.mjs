import test from "node:test";
import assert from "node:assert/strict";
import {
  categoryId,
  CATALOG_PAGE_SIZE,
  cacheableCatalogPage,
  countByCategory,
  escapeSearch,
  filterCatalog,
  parseFavorites,
  normalizeCatalogPage,
  toggleFavorite,
} from "../lib/catalog.ts";

test("shared caching excludes search, favorites and deep pages", () => {
  const query = { page: 1, category: "all", search: "", favorites: [] };
  assert.equal(cacheableCatalogPage(query), 1);
  assert.equal(cacheableCatalogPage({ ...query, page: 20 }), 20);
  assert.equal(cacheableCatalogPage({ ...query, page: 21 }), null);
  assert.equal(cacheableCatalogPage({ ...query, search: "anime" }), null);
  assert.equal(cacheableCatalogPage({ ...query, category: "favorites", favorites: ["1"] }), null);
});

test("pagination clamps requested pages to available results", () => {
  assert.deepEqual(normalizeCatalogPage(1, 0), { page: 1, totalPages: 1 });
  assert.deepEqual(normalizeCatalogPage(9, CATALOG_PAGE_SIZE + 1), { page: 2, totalPages: 2 });
  assert.deepEqual(normalizeCatalogPage(-2, 100), { page: 1, totalPages: 5 });
  assert.deepEqual(normalizeCatalogPage(NaN, 100), { page: 1, totalPages: 5 });
});

test("search punctuation is matched literally", () => {
  const pattern = new RegExp(escapeSearch("movie (4K)+ [HD]"), "i");
  assert.ok(pattern.test("Movie (4k)+ [HD]"));
  assert.equal(pattern.test("movie 444K HD"), false);
});

const sites = [
  { _id: "1", name: "Moon Cinema", url: "https://moon.example", category: { _id: "movies" }, ads: "none", quality: "1080p", tags: ["Films"] },
  { _id: "2", name: "Anime House", url: "https://anime.example", category: "anime", ads: "high", quality: "4K", tags: ["Subbed"] },
  { _id: "3", name: "Screen Room", url: "https://screen.example", category: { _id: "movies" }, ads: "low" },
  { _id: "4", name: "Uncategorized", url: "https://other.example", category: null },
];

test("category IDs support populated, unpopulated and missing categories", () => {
  assert.equal(categoryId({ _id: "movies" }), "movies");
  assert.equal(categoryId("anime"), "anime");
  assert.equal(categoryId(null), null);
});

test("category counts include each site once and ignore missing categories", () => {
  assert.deepEqual([...countByCategory(sites)], [["movies", 2], ["anime", 1]]);
  assert.equal(countByCategory([]).size, 0);
});

test("filtering supports categories and favorites", () => {
  assert.deepEqual(filterCatalog(sites, "movies", "", []).map(s => s._id), ["1", "3"]);
  assert.deepEqual(filterCatalog(sites, "favorites", "", ["2", "4"]).map(s => s._id), ["2", "4"]);
  assert.equal(filterCatalog(sites, "all", "  ", []).length, 4);
});

test("search matches names, URLs, quality, tags and no ads", () => {
  for (const [query, expected] of [
    ["  MOON ", ["1"]],
    ["anime.example", ["2"]],
    ["4k", ["2"]],
    ["films", ["1"]],
    ["no ads", ["1"]],
    ["missing", []],
  ]) {
    assert.deepEqual(filterCatalog(sites, "all", query, []).map(s => s._id), expected);
  }
});

test("search combines with the selected category and favorites", () => {
  assert.deepEqual(filterCatalog(sites, "movies", "4k", ["2"]), []);
  assert.deepEqual(filterCatalog(sites, "favorites", "anime", ["1"]), []);
});

test("favorite toggling leaves the original array unchanged", () => {
  const original = ["1"];
  assert.deepEqual(toggleFavorite(original, "2"), ["1", "2"]);
  assert.deepEqual(toggleFavorite(original, "1"), []);
  assert.deepEqual(original, ["1"]);
});

test("stored favorites tolerate missing or malformed data", () => {
  assert.deepEqual(parseFavorites(null), []);
  assert.deepEqual(parseFavorites("{"), []);
  assert.deepEqual(parseFavorites('{"id":"1"}'), []);
  assert.deepEqual(parseFavorites('["1",2,null,"3"]'), ["1", "3"]);
});
