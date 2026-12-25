"use server";
import connectDB from "@/lib/db";
import Category from "@/lib/models/categories";
import SiteRequest from "@/lib/models/siteRequest";
import { revalidatePath } from "next/cache";
import { validUrl, objectId, requireAdmin } from "@/lib/actions/admin/shared";

// ─── AI Actions ─────────────────────────────────────────────────────────────

export async function inspectSiteWithAI(targetUrl: string) {
  await requireAdmin();
  await connectDB();
  const url = validUrl(targetUrl);
  const categories = await Category.find({}, "_id name").lean();
  const { analyzeSiteWithGemini } = await import("@/lib/ai");
  const result = await analyzeSiteWithGemini(
    url,
    categories.map((c) => ({ _id: String(c._id), name: c.name }))
  );
  return result;
}

export async function analyzeRequestWithAI(requestId: string) {
  await requireAdmin();
  await connectDB();
  objectId(requestId);
  const request = await SiteRequest.findById(requestId).lean();
  if (!request) throw new Error("Request not found");

  const categories = await Category.find({}, "_id name").lean();
  const { analyzeSiteWithGemini } = await import("@/lib/ai");
  const aiResult = await analyzeSiteWithGemini(
    request.url,
    categories.map((c) => ({ _id: String(c._id), name: c.name }))
  );

  await SiteRequest.findByIdAndUpdate(requestId, {
    aiRecommendation: aiResult.statusRecommendation,
    aiReason: aiResult.recommendationReason,
    aiMetadata: {
      ads: aiResult.ads,
      quality: aiResult.quality,
      tags: aiResult.tags,
      requiresLogin: aiResult.requiresLogin,
      categorySuggestion: aiResult.categorySuggestion,
    },
    aiJob: {
      status: "completed",
      attempts: request.aiJob?.attempts ?? 0,
      nextRunAt: request.aiJob?.nextRunAt ?? new Date(),
      completedAt: new Date(),
    },
  });

  revalidatePath("/dashboard/requests");
  return aiResult;
}
