"use server";
import { randomUUID } from "node:crypto";
import connectDB from "@/lib/db";
import Site from "@/lib/models/sites";
import SiteRequest from "@/lib/models/siteRequest";
import { revalidatePath, updateTag } from "next/cache";
import { CATALOG_CACHE_TAG } from "@/lib/catalog-data";
import { requiredText, validUrl, objectId, paging, requireAdmin } from "@/lib/actions/admin/shared";

// ─── Site Requests ───────────────────────────────────────────────────────────

export async function getPaginatedRequests(
  page = 1,
  limit = 10,
  status: "pending" | "approved" | "rejected" | "all" = "all",
) {
  await requireAdmin();
  await connectDB();

  const filter = status === "all" ? {} : { status };
  const pagination = paging(page, limit);

  const [items, total] = await Promise.all([
    SiteRequest.find(filter)
      .populate("categoryId", "name slug icon")
      .sort({ createdAt: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    SiteRequest.countDocuments(filter),
  ]);

  return {
    items: JSON.parse(JSON.stringify(items)),
    total,
    page: pagination.page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateRequestStatus(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
  customSiteData?: {
    name?: string;
    logoUrl?: string;
    category?: string;
    ads?: "none" | "low" | "high";
    quality?: string;
    tags?: string[];
    requiresLogin?: boolean;
  },
) {
  await requireAdmin();
  await connectDB();
  objectId(id);
  const reviewNotes = notes ? requiredText(notes, "Notes", 1000) : "";
  const token = randomUUID();
  const now = new Date();
  const request = await SiteRequest.findOneAndUpdate(
    { _id: id, $or: [
      { reviewLeaseUntil: { $exists: false } },
      { reviewLeaseUntil: { $lte: now } },
    ] },
    { $set: { reviewLeaseToken: token, reviewLeaseUntil: new Date(now.getTime() + 60_000) } },
    { new: true },
  ).lean();
  if (!request) throw new Error("Request unavailable or already being reviewed. Please try again.");
  try {
    if (status === "approved") {
      const existingSite = await Site.exists({ url: request.url });
      if (!existingSite) {
        await Site.create({
          name: customSiteData?.name || request.name,
          url: request.url,
          logoUrl: customSiteData?.logoUrl ? validUrl(customSiteData.logoUrl) : "",
          category: customSiteData?.category || request.categoryId,
          verified: true,
          ads: customSiteData?.ads || request.aiMetadata?.ads || "none",
          quality: customSiteData?.quality || request.aiMetadata?.quality || "1080p",
          tags: customSiteData?.tags || request.aiMetadata?.tags || [],
          requiresLogin:
            typeof customSiteData?.requiresLogin === "boolean"
              ? customSiteData.requiresLogin
              : Boolean(request.aiMetadata?.requiresLogin),
        });
        updateTag(CATALOG_CACHE_TAG);
      }
    }
    const updated = await SiteRequest.updateOne(
      { _id: id, reviewLeaseToken: token },
      { $set: { status, notes: reviewNotes }, $unset: { reviewLeaseToken: "", reviewLeaseUntil: "" } },
      { runValidators: true },
    );
    if (!updated.matchedCount) throw new Error("Review expired. Please try again.");
  } finally {
    // An interrupted review becomes available when the lease expires.
    await SiteRequest.updateOne(
      { _id: id, reviewLeaseToken: token },
      { $unset: { reviewLeaseToken: "", reviewLeaseUntil: "" } },
    ).catch(() => {});
  }
  revalidatePath("/dashboard/requests");
  revalidatePath("/dashboard/sites");
}

export async function deleteRequest(id: string) {
  await requireAdmin();
  await connectDB();
  objectId(id);
  await SiteRequest.findByIdAndDelete(id);
  revalidatePath("/dashboard/requests");
}
