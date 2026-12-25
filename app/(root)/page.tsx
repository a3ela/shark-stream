import Banner from "@/components/sites/banner";
import Dectionary from "@/components/sites/dectionary";
import { getCatalogPage, getCatalogCategoryCounts, getCategories } from "@/lib/actions/sites";
import { connection } from "next/server";

export default async function HeroBanner() {
  await connection();
  const [catalog, categories, categoryCounts] = await Promise.all([
    getCatalogPage({ page: 1, category: "all", search: "", favorites: [] }),
    getCategories(),
    getCatalogCategoryCounts(),
  ]);

  return (
    <>
      <Banner siteCount={catalog.total} />
      <Dectionary initialCatalog={catalog} categories={categories} categoryCounts={categoryCounts} />
    </>
  );
}
