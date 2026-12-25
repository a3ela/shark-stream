"use server";
import connectDB from "@/lib/db";
import Site from "@/lib/models/sites";
import { requireAdmin } from "@/lib/actions/admin/shared";

// ─── URL Health Check ─────────────────────────────────────────────────────────

type UrlStatus = "live" | "dead" | "redirect" | "blocked";

async function checkOneUrl(url: string): Promise<{ status: UrlStatus; code: number | null }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    // Try HEAD first (lightweight)
    let res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    // Some servers reject HEAD — retry with GET
    if (res.status === 405) {
      res = await fetch(url, {
        method: "GET",
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      });
    }

    clearTimeout(timeoutId);
    const code = res.status;

    if (code >= 200 && code < 300) return { status: "live", code };
    if (code === 301 || code === 302 || code === 307 || code === 308)
      return { status: "redirect", code };
    if (code === 403 || code === 401 || code === 429)
      return { status: "blocked", code };
    return { status: "dead", code };
  } catch {
    clearTimeout(timeoutId);
    return { status: "dead", code: null };
  }
}

export async function checkSiteUrls() {
  await requireAdmin();
  await connectDB();

  const sites = await Site.find({}, "_id name url").lean();

  const results: {
    _id: string;
    name: string;
    url: string;
    status: UrlStatus;
    code: number | null;
  }[] = [];

  // Process in batches of 5 to avoid hammering the server
  const BATCH = 5;
  for (let i = 0; i < sites.length; i += BATCH) {
    const batch = sites.slice(i, i + BATCH);
    const batchResults = await Promise.all(
      batch.map(async (site) => {
        const { status, code } = await checkOneUrl(site.url);
        return {
          _id: String(site._id),
          name: site.name,
          url: site.url,
          status,
          code,
        };
      })
    );
    results.push(...batchResults);
  }

  return results;
}
