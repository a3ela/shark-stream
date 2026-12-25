import { MongoClient } from "mongodb";
import { Types } from "mongoose";
import { getSession } from "@/lib/auth/auth";

declare global {
  var _adminMongoClient: MongoClient | undefined;
}

export let client: MongoClient;
if (process.env.NODE_ENV === "development") {
  if (!global._adminMongoClient) {
    global._adminMongoClient = new MongoClient(process.env.MONGODB_URL as string);
  }
  client = global._adminMongoClient;
} else {
  client = new MongoClient(process.env.MONGODB_URL as string);
}
export const requestCooldowns = new Map<string, number>();

export function requiredText(value: unknown, field: string, max = 500) {
  if (typeof value !== "string") throw new Error(`${field} is required`);
  const text = value.trim();
  if (!text || text.length > max)
    throw new Error(`Enter a valid ${field.toLowerCase()}`);
  return text;
}

export function validUrl(value: unknown) {
  const text = requiredText(value, "URL", 2048);
  try {
    const url = new URL(text);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    return url.toString();
  } catch {
    throw new Error("Enter a valid http or https URL");
  }
}

export function objectId(value: string, field = "ID") {
  if (!Types.ObjectId.isValid(value))
    throw new Error(`Invalid ${field.toLowerCase()}`);
  return value;
}

export function paging(page: number, limit: number) {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeLimit = Number.isInteger(limit)
    ? Math.min(Math.max(limit, 1), 100)
    : 10;
  return { page: safePage, limit: safeLimit, skip: (safePage - 1) * safeLimit };
}

// ─── Auth guard ──────────────────────────────────────────────────────────────

export async function requireAdmin() {
  const session = await getSession();
  if (!session || (session.user as { role?: string }).role !== "admin") {
    throw new Error("Unauthorized");
  }
  return session;
}
