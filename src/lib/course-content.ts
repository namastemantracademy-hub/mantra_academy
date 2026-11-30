// What a course page shows, section by section.
// Order of priority: what you saved in Admin  →  the built-in text (course-experience.ts)  →  older database fields.
// Used by the course page, the course cards and the Admin editor, so Admin always shows exactly what visitors see.
import type { Course } from "@/lib/initial-data";
import { DEFAULT_FACTS, type CourseExperience } from "@/lib/course-experience";
import { formatRupees, normalizeFeeType } from "@/lib/fees";

export type Faq = { question: string; answer: string };

/** Text saved from the Admin course editor. A missing (or null) part uses the built-in text. */
export type CoursePageText = {
  title?: string | null;
  subtitle?: string | null;
  lead?: string | null;
  cardLine?: string | null;
  facts?: [string, string][] | null;
  forYou?: string[] | null;
  includes?: string[] | null;
  faqs?: Faq[] | null;
};

export const PAGE_TEXT_KEYS = ["title", "subtitle", "lead", "cardLine", "facts", "forYou", "includes", "faqs"] as const;
export type PageTextKey = (typeof PAGE_TEXT_KEYS)[number];

export const DEFAULT_GROUP_INCLUDES = ["Live classes on Google Meet", "Fixed batch timing, small group", "Every class recorded", "WhatsApp group support"];
export const REFUND_FAQ: Faq = {
  question: "Can I get a refund?",
  answer: "Yes — within 7 days of payment or before your second class, minus the small payment-gateway charge. [Read the refund policy](/refund-policy).",
};

function plain(md?: string) {
  return (md || "").replace(/[#*_`>\[\]]/g, "").replace(/\s+/g, " ").trim();
}

const has = <T,>(v: T | null | undefined): v is T => v !== undefined && v !== null;

export type ResolvedContent = {
  title: string;
  subtitle: string;
  lead: string;
  cardLine: string;
  facts: [string, string][];
  forYou: string[];
  includes: string[];
  /** true when the Fees section shows a list of what's included (or a personal card). */
  showIncludes: boolean;
  faqs: Faq[];
};

/** The built-in text only (what "Reset to original" goes back to). */
export function builtInContent(course: Partial<Course>, x: CourseExperience): ResolvedContent {
  const full = normalizeFeeType(course.feeType) === "full";
  const price = typeof course.price === "number" ? course.price : undefined;
  const facts: [string, string][] =
    x.facts ||
    ([
      course.lectures ? [`${course.lectures} live classes`, "on Google Meet"] : DEFAULT_FACTS[0],
      course.language ? [course.language.split(/[\\/,]/)[0].trim(), course.level || "All levels"] : null,
      DEFAULT_FACTS[1],
      price !== undefined ? [formatRupees(price), full ? "complete fee" : "registration + 1st month"] : null,
    ].filter(Boolean) as [string, string][]);
  const forYou =
    x.forYou ||
    (course.whoCanAttend || []).map((w) => (w.description ? `${w.title} — ${plain(w.description)}` : w.title)).slice(0, 6);
  const faqs = x.faqs || [...(course.faqs || []).filter((f) => f && (f.question || f.answer)), REFUND_FAQ];
  return {
    title: x.displayTitle || course.title || "",
    subtitle: x.subtitle || "",
    lead: x.lead || course.description || "",
    cardLine: x.cardLine || course.description || "",
    facts,
    forYou,
    includes: x.includes || DEFAULT_GROUP_INCLUDES,
    showIncludes: Boolean(x.includes),
    faqs,
  };
}

/** What visitors see: Admin text where saved, otherwise the built-in text. */
export function resolveContent(course: Partial<Course> & { page?: CoursePageText | null }, x: CourseExperience, useAdminText = true): ResolvedContent {
  const base = builtInContent(course, x);
  const p: CoursePageText = (useAdminText && course.page) || {};
  return {
    title: has(p.title) && p.title.trim() ? p.title : base.title,
    subtitle: has(p.subtitle) ? p.subtitle : base.subtitle,
    lead: has(p.lead) ? p.lead : base.lead,
    cardLine: has(p.cardLine) && p.cardLine.trim() ? p.cardLine : base.cardLine,
    facts: has(p.facts) ? p.facts.filter(([b]) => b && b.trim()) : base.facts,
    forYou: has(p.forYou) ? p.forYou.filter((t) => t && t.trim()) : base.forYou,
    includes: has(p.includes) ? p.includes.filter((t) => t && t.trim()) : base.includes,
    showIncludes: has(p.includes) ? p.includes.some((t) => t && t.trim()) : base.showIncludes,
    faqs: has(p.faqs) ? p.faqs.filter((f) => f && f.question && f.question.trim()) : base.faqs,
  };
}
