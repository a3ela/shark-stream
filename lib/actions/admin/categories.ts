"use server";
import connectDB from "@/lib/db";
import Category from "@/lib/models/categories";
import Site from "@/lib/models/sites";
import SiteRequest from "@/lib/models/siteRequest";
import { revalidatePath, updateTag } from "next/cache";
import { CATALOG_CACHE_TAG } from "@/lib/catalog-data";
import { requiredText, objectId, paging, requireAdmin } from "@/lib/actions/admin/shared";

// ─── Categories ──────────────────────────────────────────────────────────────

export async function getPaginatedCategories(page = 1, limit = 10) {
  await requireAdmin();
  await connectDB();

  const pagination = paging(page, limit);
  const [items, total] = await Promise.all([
    Category.find()
      .sort({ order: 1, name: 1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Category.countDocuments(),
  ]);

  return {
    items: JSON.parse(JSON.stringify(items)),
    total,
    page: pagination.page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function createCategory(data: {
  name: string;
  slug: string;
  description: string;
  icon: string;
  showEmpty: boolean;
  order: number;
}) {
  await requireAdmin();
  await connectDB();
  const category = await Category.create({
    ...data,
    name: requiredText(data.name, "Name", 100),
    slug: requiredText(data.slug, "Slug", 120).toLowerCase(),
    description: requiredText(data.description, "Description", 500),
    icon: requiredText(data.icon, "Icon", 100),
    order: Number.isFinite(data.order)
      ? Math.max(0, Math.floor(data.order))
      : 0,
  });
  updateTag(CATALOG_CACHE_TAG);
  revalidatePath("/dashboard/categories");
  return JSON.parse(JSON.stringify(category));
}

export async function updateCategory(
  id: string,
  data: Partial<{
    name: string;
    slug: string;
    description: string;
    icon: string;
    showEmpty: boolean;
    order: number;
  }>,
) {
  await requireAdmin();
  await connectDB();
  objectId(id);
  const category = await Category.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  }).lean();
  if (!category) throw new Error("Category not found");
  updateTag(CATALOG_CACHE_TAG);
  revalidatePath("/dashboard/categories");
  return JSON.parse(JSON.stringify(category));
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  await connectDB();
  objectId(id);
  const linkedSites = await Site.exists({ category: id });
  const linkedRequests = await SiteRequest.exists({ categoryId: id });
  if (linkedSites || linkedRequests)
    throw new Error(
      "Move or remove related sites and requests before deleting this category",
    );
  await Category.findByIdAndDelete(id);
  updateTag(CATALOG_CACHE_TAG);
  revalidatePath("/dashboard/categories");
}
