import mongoose, { Schema, Document } from "mongoose";
import { databaseIndexes } from "@/lib/db-indexes.mjs";

export interface ISite extends Document {
  name: string;
  url: string;
  logoUrl: string;
  category: mongoose.Types.ObjectId;
  verified: boolean;
  ads?: "none" | "low" | "high";
  quality?: string;
  tags?: string[];
  requiresLogin?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const siteSchema: Schema = new Schema<ISite>(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
    logoUrl: { type: String, required: true, default: "" },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    verified: { type: Boolean, default: false },
    ads: {
      type: String,
      enum: ["none", "low", "high"],
      default: "none",
    },
    quality: { type: String, default: "" },
    tags: { type: [String], default: [] },
    requiresLogin: { type: Boolean, default: false },
  },
  { timestamps: true },
);

for (const index of databaseIndexes.sites) {
  siteSchema.index(index.key);
}

export default mongoose.models.Site ||
  mongoose.model<ISite>("Site", siteSchema);
