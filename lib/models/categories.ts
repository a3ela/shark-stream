import mongoose, { Schema, Document } from "mongoose";
import { databaseIndexes } from "@/lib/db-indexes.mjs";

export interface ICategory extends Document {
  name: string;
  slug: string;
  description: string;
  icon: string;
  showEmpty: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema: Schema = new Schema<ICategory>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, required: true },
    showEmpty: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

for (const index of databaseIndexes.categories) {
  CategorySchema.index(index.key, index.unique ? { unique: true } : {});
}

export default mongoose.models.Category ||
  mongoose.model<ICategory>("Category", CategorySchema);
