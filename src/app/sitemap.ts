// /sitemap.xml: every public page, course and article, so Google finds new ones quickly.
import type { MetadataRoute } from "next";
import { getPublicCourses } from "@/services/courseService";
import { getAllPosts } from "@/services/blogService";
import { SITE_URL } from "@/lib/share-meta";

export const revalidate = 3600;

const when = (d: any) => {
  const t = d ? new Date(d) : null;
  return t && !isNaN(t.getTime()) ? t : undefined;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, posts] = await Promise.all([getPublicCourses().catch(() => []), getAllPosts().catch(() => [])]);
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/courses`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/refund-policy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];
  for (const c of courses as any[]) {
    if (c?.slug) pages.push({ url: `${SITE_URL}/courses/${c.slug}`, lastModified: when(c.updatedAt), changeFrequency: "weekly", priority: 0.8 });
  }
  for (const p of posts as any[]) {
    if (p?.slug) pages.push({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: when(p.updatedAt || p.date || p.createdAt), changeFrequency: "monthly", priority: 0.7 });
  }
  return pages;
}
