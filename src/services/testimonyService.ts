import { refreshSite } from "@/lib/refresh-site";
import connectToDatabase from "../lib/mongodb";
import { Testimony } from "../models/testimony";

export async function getTestimonies() {
  await connectToDatabase();
  return Testimony.find().sort({ createdAt: -1 }).lean();
}

export async function getTestimonyById(id: string) {
  await connectToDatabase();
  return Testimony.findById(id).lean();
}

async function createOrUpdateTestimonyImpl(data: any) {
  await connectToDatabase();
  if (!data.name) throw new Error("Testimony must have a name");
  if (!data.feedback) throw new Error("Feedback is required");

  if (data._id) {
    const id = data._id;
    delete data._id;
    return Testimony.updateOne({ _id: id }, { $set: data }, { upsert: true });
  }

  return Testimony.create(data);
}

async function deleteTestimonyImpl(id: string) {
  await connectToDatabase();
  return Testimony.deleteOne({ _id: id });
}

// Refresh the cached public pages after every change.
export async function createOrUpdateTestimony(...args: Parameters<typeof createOrUpdateTestimonyImpl>) {
  const result = await createOrUpdateTestimonyImpl(...args);
  refreshSite();
  return result;
}

export async function deleteTestimony(...args: Parameters<typeof deleteTestimonyImpl>) {
  const result = await deleteTestimonyImpl(...args);
  refreshSite();
  return result;
}
