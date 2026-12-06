import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllPosts, getPostBySlug } from "@/services/blogService";
import { getCourseBySlug } from "@/services/courseService";
import { isHiddenCourse } from "@/lib/course-experience";
import { renderArticle, readMinutes } from "@/lib/article-markdown";
import { SacredArticle } from "@/components/home/sacred-article";
import { READING_PREFS_SCRIPT } from "@/lib/reading-prefs";
import { shareMeta, shareImage } from "@/lib/share-meta";
import { cormorant, inter, tiro } from "../../courses/[slug]/fonts";

// Cached and refreshed every 5 minutes; Admin changes refresh it at once (see lib/refresh-site.ts).
export const revalidate = 300;
// Build each page on its first visit, then keep it cached.
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post: any = await getPostBySlug(slug);
  if (!post) return { title: "Article not found | Mantra Academy" };
  const title = String(post.title || "").replace(/\*/g, "");
  const date = post.date || post.createdAt;
  return shareMeta({
    title: `${title} | Mantra Academy`,
    description: post.excerpt || undefined,
    path: `/blog/${slug}`,
    image: shareImage(post.image),
    imageAlt: title,
    type: "article",
    publishedTime: date ? new Date(date).toISOString() : undefined,
    authors: post.author ? [String(post.author)] : undefined,
  });
}

const when = (p: any) => new Date(p.date || p.createdAt || 0).getTime() || 0;

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const postDoc: any = await getPostBySlug(slug);
  if (!postDoc) notFound();
  const post = JSON.parse(JSON.stringify(postDoc));

  const courseSlug = typeof post.course === "string" ? post.course.trim() : "";
  const [courseDoc, all] = await Promise.all([
    courseSlug && !isHiddenCourse(courseSlug) ? getCourseBySlug(courseSlug).catch(() => null) : Promise.resolve(null),
    getAllPosts().catch(() => []),
  ]);
  const course = courseDoc ? JSON.parse(JSON.stringify(courseDoc)) : null;

  // Continue reading: posts about the same course first, then the newest.
  const others = (JSON.parse(JSON.stringify(all || [])) as any[]).filter((p) => p.slug !== slug);
  others.sort((a, b) => Number(Boolean(courseSlug) && b.course === courseSlug) - Number(Boolean(courseSlug) && a.course === courseSlug) || when(b) - when(a));
  const related = others.slice(0, 2).map(({ slug, title, excerpt, author, date, createdAt, image }) => ({ slug, title, excerpt, author, date, createdAt, image }));

  const { html, words } = renderArticle(post.content || "");
  return (
    <div className={`${cormorant.variable} ${inter.variable} ${tiro.variable}`}>
      {/* Apply the reader's saved reading mode and text size before the page paints (no flash). */}
      <script dangerouslySetInnerHTML={{ __html: READING_PREFS_SCRIPT }} />
      <SacredArticle post={{ ...post, content: undefined }} html={html} minutes={readMinutes(words)} course={course} related={related} />
    </div>
  );
}
