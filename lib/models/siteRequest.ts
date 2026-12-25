import mongoose, { Schema, Document } from "mongoose";
import { databaseIndexes } from "@/lib/db-indexes.mjs";

export interface ISiteRequest extends Document {
  name: string;
  url: string;
  categoryId: mongoose.Types.ObjectId;
  submittedBy: string; // user id
  submittedByEmail: string;
  status: "pending" | "approved" | "rejected";
  notes?: string;
  aiRecommendation?: "approved" | "rejected";
  aiReason?: string;
  reviewLeaseToken?: string;
  reviewLeaseUntil?: Date;
  aiMetadata?: {
    ads?: "none" | "low" | "high";
    quality?: string;
    tags?: string[];
    requiresLogin?: boolean;
    categorySuggestion?: string;
  };
  aiJob?: {
    status: "queued" | "running" | "completed" | "failed";
    attempts: number;
    nextRunAt: Date;
    leaseUntil?: Date;
    leaseToken?: string;
    lastError?: string;
    completedAt?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const SiteRequestSchema: Schema = new Schema<ISiteRequest>(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    submittedBy: { type: String, required: true },
    submittedByEmail: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    notes: { type: String, default: "" },
    aiRecommendation: {
      type: String,
      enum: ["approved", "rejected"],
    },
    aiReason: { type: String, default: "" },
    reviewLeaseToken: String,
    reviewLeaseUntil: Date,
    aiMetadata: {
      ads: { type: String, enum: ["none", "low", "high"], default: "none" },
      quality: { type: String, default: "" },
      tags: { type: [String], default: [] },
      requiresLogin: { type: Boolean, default: false },
      categorySuggestion: { type: String, default: "" },
    },
    aiJob: {
      type: new Schema({
        status: { type: String, enum: ["queued", "running", "completed", "failed"], required: true },
        attempts: { type: Number, required: true, default: 0 },
        nextRunAt: { type: Date, required: true },
        leaseUntil: Date,
        leaseToken: String,
        lastError: String,
        completedAt: Date,
      }, { _id: false }),
      default: undefined,
    },
  },
  { timestamps: true },
);

for (const index of databaseIndexes.siterequests) {
  SiteRequestSchema.index(index.key);
}

export default mongoose.models.SiteRequest ||
  mongoose.model<ISiteRequest>("SiteRequest", SiteRequestSchema);
