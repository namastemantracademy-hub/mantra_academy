import mongoose, { Schema, Document } from "mongoose";

export interface ICourse extends Document {
  slug: string;
  title: string;
  category?: string;
  featured?: boolean;
  image?: string;
  description?: string;
  fullDescription?: string;
  price?: number;
  feeType?: "registration" | "full";
  rating?: number;
  reviews?: number;
  // total duration in minutes
  duration?: number;
  lectures?: number;
  level?: string;
  language?: string;
  // resources field removed
  instructor?: any;
  curriculum?: any[];
  faqs?: any[];
  highlights?: any[];
  whoCanAttend?: any[];
  // small badges/info cards shown on course page
  badges?: { title: string; subtitle?: string; icon?: string }[];
  startDate?: Date;
  // shown on the course page; edit in admin
  studentsCompleted?: string;
  studentRating?: string;
  batchInfo?: string;
  // false = show "Join the waitlist" instead of Pay & Enroll
  registrationsOpen?: boolean;
  priceUSD?: number;
  personalClasses?: boolean;
  // course-page text saved from the Admin editor (lib/course-content.ts)
  page?: any;
}

const LessonSchema = new Schema({
  title: String,
  // store lesson duration as minutes (number)
  durationMinutes: Number,
}, { _id: false });

const CurriculumSchema = new Schema({
  title: String,
  lessons: [LessonSchema],
}, { _id: false });

const InstructorSchema = new Schema({
  name: String,
  title: String,
  image: Schema.Types.Mixed,
}, { _id: false });

const CourseSchema = new Schema<ICourse>({
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  category: { type: String, default: "Course" },
  featured: { type: Boolean, default: false },
  // Keep flexible for legacy string urls or cloudinary metadata
  image: { type: Schema.Types.Mixed, required: true },
  description: { type: String, required: true },
  fullDescription: { type: String, default: "" },
  price: { type: Number, required: true },
  // "registration" = registration fee that also covers the first month; "full" = total fee
  feeType: { type: String, enum: ["registration", "full"], default: "registration" },
  rating: Number,
  reviews: Number,
  // total duration in minutes
  duration: Number,
  lectures: Number,
  level: { type: String, default: "All levels" },
  language: { type: String, default: "English" },
  // resources field removed
  instructor: InstructorSchema,
  curriculum: [CurriculumSchema],
  faqs: [{ question: String, answer: String }],
  highlights: [{ title: String, description: String }],
  whoCanAttend: [{ title: String, description: String }],
  badges: [{ title: String, subtitle: String, icon: String }],
  startDate: { type: Date },
  studentsCompleted: { type: String, default: "" },
  studentRating: { type: String, default: "" },
  batchInfo: { type: String, default: "" },
  registrationsOpen: { type: Boolean, default: true },
  priceUSD: { type: Number },
  personalClasses: { type: Boolean },
  page: { type: Schema.Types.Mixed },
}, { timestamps: true, minimize: false });

// Replace cached model if it used the old image:String path
if (mongoose.models.Course) {
  try {
    const existing = (mongoose.models.Course as any).schema;
    const imgPath = existing && existing.path && existing.path('image');
    if (imgPath && imgPath.instance === 'String') delete mongoose.models.Course;
  } catch (e) {}
}

export const Course = mongoose.models.Course || mongoose.model<ICourse>("Course", CourseSchema);
