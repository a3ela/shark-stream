"use server";

import {
  readPublicCatalog,
  readCategories,
  readCategoryCounts,
} from "@/lib/catalog-data";
import type { CatalogPage, CatalogQuery } from "@/lib/catalog";

export async function getCatalogPage(query: CatalogQuery): Promise<CatalogPage> {
  return readPublicCatalog(query);
}

export async function getCatalogCategoryCounts(): Promise<Record<string, number>> {
  return readCategoryCounts();
}

export async function getCategories() {
  return readCategories();
}
