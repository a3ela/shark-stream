"use server";
import connectDB from "@/lib/db";
import Category from "@/lib/models/categories";
import Site from "@/lib/models/sites";
import SiteRequest from "@/lib/models/siteRequest";
import { client, requireAdmin } from "@/lib/actions/admin/shared";

// ─── Stats ───────────────────────────────────────────────────────────────────

export async function getAdminStats() {
  await requireAdmin();
  await connectDB();
  const db = client.db();

  const [categories, sites, pendingRequests, users] = await Promise.all([
    Category.countDocuments(),
    Site.countDocuments(),
    SiteRequest.countDocuments({ status: "pending" }),
    db.collection("user").countDocuments(),
  ]);

  return { categories, sites, pendingRequests, users };
}
