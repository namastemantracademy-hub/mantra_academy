import type { Metadata } from "next";
import { shareMeta } from "@/lib/share-meta";
import { getPublicCourses } from "../../services/courseService";
import { SacredCoursesList } from "@/components/course/sacred-courses-list";
import { cormorant, inter, tiro } from "./[slug]/fonts";

// Force dynamic rendering so courses list always reflects DB state
// Cached and refreshed every 5 minutes; Admin changes refresh it at once (see lib/refresh-site.ts).
export const revalidate = 300;

export const metadata: Metadata = shareMeta({
  title: "Courses — Vedic Chanting, Pūjā & Sanskrit | Mantra Academy",
  description: "Live, guided courses in Vedic chanting, Śrī Rudram, Pūjā Vidhi and Sanskrit — taught in the Gurukula tradition with correct svara, meaning and personal correction.",
  path: "/courses",
});

export default async function CoursesPage() {
  const courses = await getPublicCourses();
  // Convert Mongoose documents to plain JSON-safe objects before passing to client components
  const coursesData = JSON.parse(JSON.stringify(courses || []));
  return (
    <div className={`${cormorant.variable} ${inter.variable} ${tiro.variable}`}>
      <SacredCoursesList courses={coursesData} />
    </div>
  );
}
