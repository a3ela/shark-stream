"use server";
import connectDB from "@/lib/db";
import Site from "@/lib/models/sites";
import { revalidatePath, updateTag } from "next/cache";
import { CATALOG_CACHE_TAG } from "@/lib/catalog-data";
import { requiredText, validUrl, objectId, paging, requireAdmin } from "@/lib/actions/admin/shared";

// ─── Sites ───────────────────────────────────────────────────────────────────

export async function getPaginatedSites(page = 1, limit = 10, search = "") {
  await requireAdmin();
  await connectDB();

  const pagination = paging(page, limit);
  const normalizedSearch = search.trim();
  const filter = normalizedSearch
    ? {
        $or: [
          { name: { $regex: normalizedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
          { url: { $regex: normalizedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        ],
      }
    : {};
  const [items, total] = await Promise.all([
    Site.find(filter)
      .populate("category", "name slug icon")
      .sort({ createdAt: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Site.countDocuments(filter),
  ]);

  return {
    items: JSON.parse(JSON.stringify(items)),
    total,
    page: pagination.page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function createSite(data: {
  name: string;
  url: string;
  logoUrl: string;
  category: string;
  verified: boolean;
  ads?: "none" | "low" | "high";
  quality?: string;
  tags?: string[];
  requiresLogin?: boolean;
}) {
  await requireAdmin();
  await connectDB();
  const site = await Site.create({
    ...data,
    name: requiredText(data.name, "Name", 100),
    url: validUrl(data.url),
    logoUrl: data.logoUrl ? validUrl(data.logoUrl) : "",
    category: objectId(data.category, "Category"),
    ads: ["none", "low", "high"].includes(data.ads || "") ? data.ads : "none",
    quality: data.quality?.trim() || "",
    tags: Array.isArray(data.tags)
      ? data.tags.map((t) => t.trim()).filter(Boolean)
      : [],
    requiresLogin: Boolean(data.requiresLogin),
  });
  updateTag(CATALOG_CACHE_TAG);
  revalidatePath("/dashboard/sites");
  return JSON.parse(JSON.stringify(site));
}

export async function updateSite(
  id: string,
  data: Partial<{
    name: string;
    url: string;
    logoUrl: string;
    category: string;
    verified: boolean;
    ads: "none" | "low" | "high";
    quality: string;
    tags: string[];
    requiresLogin: boolean;
  }>,
) {
  await requireAdmin();
  await connectDB();
  objectId(id);
  const site = await Site.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  }).lean();
  if (!site) throw new Error("Site not found");
  updateTag(CATALOG_CACHE_TAG);
  revalidatePath("/dashboard/sites");
  return JSON.parse(JSON.stringify(site));
}

export async function deleteSite(id: string) {
  await requireAdmin();
  await connectDB();
  objectId(id);
  await Site.findByIdAndDelete(id);
  updateTag(CATALOG_CACHE_TAG);
  revalidatePath("/dashboard/sites");
}
