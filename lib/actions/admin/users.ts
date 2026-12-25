"use server";
import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { client, requiredText, paging, requireAdmin } from "@/lib/actions/admin/shared";

// ─── Users ───────────────────────────────────────────────────────────────────

export async function getPaginatedUsers(page = 1, limit = 10, search = "", role = "all") {
  await requireAdmin();
  const db = client.db();

  const pagination = paging(page, limit);
  const query: import("mongodb").Filter<import("mongodb").Document> = {};
  const normalizedSearch = search.trim();
  if (normalizedSearch) {
    const escapedSearch = normalizedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [
      { name: { $regex: escapedSearch, $options: "i" } },
      { email: { $regex: escapedSearch, $options: "i" } },
    ];
  }
  if (role === "admin" || role === "user") query.role = role;
  const [items, total] = await Promise.all([
    db
      .collection("user")
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .toArray(),
    db.collection("user").countDocuments(query),
  ]);

  return {
    items: JSON.parse(JSON.stringify(items)),
    total,
    page: pagination.page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateUserRole(userId: string, role: "admin" | "user") {
  const session = await requireAdmin();
  if (!Types.ObjectId.isValid(userId)) throw new Error("Invalid user ID");
  if (session.user.id === userId && role !== "admin")
    throw new Error("You cannot remove your own admin access");
  const db = client.db();
  const { ObjectId } = await import("mongodb");

  await db
    .collection("user")
    .updateOne({ _id: new ObjectId(userId) }, { $set: { role } });

  revalidatePath("/dashboard/users");
}

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
  role: "admin" | "user";
}) {
  await requireAdmin();
  const name = requiredText(data.name, "Name", 100);
  const email = requiredText(data.email, "Email", 254).toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email))
    throw new Error("Enter a valid email address");
  if (data.password.length < 8 || data.password.length > 128)
    throw new Error("Password must be between 8 and 128 characters");

  const { auth } = await import("@/lib/auth/auth");

  // Call better-auth sign up without passing headers
  // This ensures the new session cookie isn't set on the admin's browser
  const res = await auth.api.signUpEmail({
    body: {
      email,
      password: data.password,
      name,
    },
  });

  if (res?.user?.id && data.role === "admin") {
    // Manually set them to admin immediately after creation
    const db = client.db();
    await db
      .collection("user")
      .updateOne({ id: res.user.id }, { $set: { role: "admin" } });
  }

  revalidatePath("/dashboard/users");
  return { success: true };
}
