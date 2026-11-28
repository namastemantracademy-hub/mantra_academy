import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SacredCoursePage } from "@/components/course/sacred-course-page";
import { getCourseBySlug } from "@/services/courseService";
import { getCourseExperience } from "@/lib/course-experience";
import { getPersonalPricing } from "@/services/settingsService";
import { cormorant, inter, tiro } from "../[slug]/fonts";

// The Rudram USA batch page: content from course-experience "rudram-usa", photo and ratings from the Rudra course record.
const KEY = "rudram-usa";
const RUDRA = "rudrachamakam-course";

// Cached and refreshed every 5 minutes; Admin changes refresh it at once (see lib/refresh-site.ts).
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const x = getCourseExperience(KEY);
  const images = [{ url: `/images/share/${RUDRA}.jpg?v=2`, width: 1200, height: 630, alt: "Śrī Rudram · USA batch" }];
  return {
    metadataBase: new URL("https://www.mantracademy.in"),
    title: x.seo?.title,
    description: x.seo?.description,
    openGraph: { title: x.share?.title, description: x.share?.text, url: `/courses/${KEY}`, siteName: "Mantra Academy", type: "website", images },
    twitter: { card: "summary_large_image", title: x.share?.title, description: x.share?.text, images },
  };
}

export default async function RudramUsaPage() {
  const courseDoc = await getCourseBySlug(RUDRA);
  if (!courseDoc) notFound();
  const course = JSON.parse(JSON.stringify(courseDoc));
  const personalPricing = await getPersonalPricing();
  return (
    <div className={`${cormorant.variable} ${inter.variable} ${tiro.variable}`}>
      <SacredCoursePage course={course} personalPricing={personalPricing} experienceKey={KEY} />
    </div>
  );
}
