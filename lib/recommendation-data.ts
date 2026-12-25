import connectDB from "@/lib/db";
import Site from "@/lib/models/sites";
import { readCategories } from "@/lib/catalog-data";
import { escapeSearch } from "@/lib/catalog";
import { scoreRecommendation, type RecommendationIntent } from "@/lib/recommendations";

const CANDIDATE_LIMIT = 80;
const RECOMMENDATION_LIMIT = 12;

export async function getRecommendationCandidates(intent: RecommendationIntent) {
  await connectDB();
  const terms = [...new Set([...intent.current, ...intent.context])];
  const filter: Record<string, unknown> = {};
  if (terms.length) {
    const pattern = new RegExp(terms.map(escapeSearch).join("|"), "i");
    const categories = await readCategories();
    const categoryIds = categories
      .filter((category) => pattern.test(category.name) || pattern.test(category.slug))
      .map((category) => category._id);
    filter.$or = [
      { name: pattern }, { url: pattern }, { tags: pattern }, { quality: pattern },
      ...(categoryIds.length ? [{ category: { $in: categoryIds } }] : []),
    ];
  } else if (intent.noAds || intent.noLogin) {
    if (intent.noAds) filter.ads = "none";
    if (intent.noLogin) filter.requiresLogin = false;
  } else {
    // Broad requests get a small, recent selection of checked sites.
    filter.verified = true;
  }

  const sites = await Site.find(filter)
    .select("name url category ads quality tags requiresLogin verified")
    .populate("category", "name slug")
    .sort({ createdAt: -1, _id: -1 })
    .limit(CANDIDATE_LIMIT)
    .lean();
  return sites
    .map((site: {
      name: string; url: string; category?: { name?: string; slug?: string } | null;
      ads?: string; quality?: string; tags?: string[]; requiresLogin?: boolean; verified?: boolean;
    }) => ({ site, score: scoreRecommendation(site, intent) }))
    .sort((a: { score: number }, b: { score: number }) => b.score - a.score)
    .slice(0, RECOMMENDATION_LIMIT)
    .map(({ site }: { site: {
      name: string; url: string; category?: { name?: string } | null; ads?: string;
      quality?: string; tags?: string[]; requiresLogin?: boolean; verified?: boolean;
    } }) => ({
      name: site.name, url: site.url, category: site.category?.name ?? "",
      ads: site.ads, quality: site.quality, tags: site.tags?.slice(0, 6) ?? [],
      requiresLogin: site.requiresLogin, verified: site.verified,
    }));
}
