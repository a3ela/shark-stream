"use server";
import { queuedAnalysis } from "@/lib/jobs/site-analysis-state.mjs";
import connectDB from "@/lib/db";
import SiteRequest from "@/lib/models/siteRequest";
import { getSession } from "@/lib/auth/auth";
import { requestCooldowns, requiredText, validUrl, objectId } from "@/lib/actions/admin/shared";

// ─── Public: Submit Site Request ─────────────────────────────────────────────

export async function submitSiteRequest(data: {
  name: string;
  url: string;
  categoryId: string;
  submittedByEmail: string;
}) {
  try {
    await connectDB();
    const name = requiredText(data.name, "Site name", 100);
    const url = validUrl(data.url);
    const categoryId = objectId(data.categoryId, "Category");
    const email = requiredText(
      data.submittedByEmail,
      "Email",
      254,
    ).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email))
      return { success: false, error: "Enter a valid email address" };
    const now = Date.now();
    if ((requestCooldowns.get(email) ?? 0) > now - 300_000)
      return {
        success: false,
        error: "Please wait a few minutes before submitting another request.",
      };
    const session = await getSession();
    const req = await SiteRequest.create({
      name,
      url,
      categoryId,
      submittedBy: session?.user.id ?? "anonymous",
      submittedByEmail: session?.user.email ?? email,
      aiJob: queuedAnalysis(),
    });
    requestCooldowns.set(email, now);

    return { success: true, request: JSON.parse(JSON.stringify(req)) };
  } catch (error: unknown) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to submit request",
    };
  }
}
