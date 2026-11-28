import { refreshSite } from "@/lib/refresh-site";
import connectToDatabase from "../lib/mongodb";
import { Instructor } from "../models/instructor";

export async function getAllInstructors() {
  await connectToDatabase();
  return Instructor.find().sort({ name: 1 }).lean();
}

export async function getInstructorById(id: string) {
  await connectToDatabase();
  return Instructor.findById(id).lean();
}

async function createOrUpdateInstructorImpl(data: any) {
  await connectToDatabase();
  if (data._id) {
    return Instructor.updateOne({ _id: data._id }, { $set: data });
  }
  if (!data.name) throw new Error("Instructor must have a name");
  return Instructor.create(data);
}

async function deleteInstructorImpl(id: string) {
  await connectToDatabase();
  return Instructor.deleteOne({ _id: id });
}

// Refresh the cached public pages after every change.
export async function createOrUpdateInstructor(...args: Parameters<typeof createOrUpdateInstructorImpl>) {
  const result = await createOrUpdateInstructorImpl(...args);
  refreshSite();
  return result;
}

export async function deleteInstructor(...args: Parameters<typeof deleteInstructorImpl>) {
  const result = await deleteInstructorImpl(...args);
  refreshSite();
  return result;
}
