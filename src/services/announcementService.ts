import { refreshSite } from "@/lib/refresh-site";
import connectToDatabase from "../lib/mongodb";
import { Announcement } from "../models/announcement";

export async function getAnnouncements() {
  await connectToDatabase();
  return Announcement.find().sort({ createdAt: -1 }).lean();
}

async function createOrUpdateAnnouncementImpl(data: any) {
  await connectToDatabase();
  if (!data.title) throw new Error("Announcement must have a title");
  return Announcement.updateOne({ title: data.title }, { $set: data }, { upsert: true });
}

async function deleteAnnouncementImpl(title: string) {
  await connectToDatabase();
  return Announcement.deleteOne({ title });
}

// Refresh the cached public pages after every change.
export async function createOrUpdateAnnouncement(...args: Parameters<typeof createOrUpdateAnnouncementImpl>) {
  const result = await createOrUpdateAnnouncementImpl(...args);
  refreshSite();
  return result;
}

export async function deleteAnnouncement(...args: Parameters<typeof deleteAnnouncementImpl>) {
  const result = await deleteAnnouncementImpl(...args);
  refreshSite();
  return result;
}
