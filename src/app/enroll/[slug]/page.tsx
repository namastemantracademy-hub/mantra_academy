// Checkout: student details, then pay by UPI (no fee, checked by an admin) or by card through Razorpay (unchanged).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCourseBySlug } from "@/services/courseService";
import { getCourseExperience, isHiddenCourse } from "@/lib/course-experience";
import { resolveContent } from "@/lib/course-content";
import { batchStatus } from "@/lib/batch";
import { isChildCourse } from "@/lib/consent";
import { qrSvg, upiLink } from "@/lib/qr";
import { enrolmentCode, upiSettings } from "@/lib/upi";
import { EnrollCheckout } from "@/components/enroll-checkout";
import { cormorant, inter, tiro } from "../../courses/[slug]/fonts";

// Every visit gets its own enrolment code, so this page is never cached.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Enrol | Mantra Academy",
  robots: { index: false, follow: false },
};

export default async function EnrollPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (isHiddenCourse(slug)) notFound();
  const doc: any = await getCourseBySlug(slug);
  if (!doc) notFound();
  const course = JSON.parse(JSON.stringify(doc));
  const x = getCourseExperience(slug);
  const title = resolveContent(course, x).title || course.title;
  const price = Number(course.price);
  const payable = Number.isFinite(price) && price >= 1 && course.registrationsOpen !== false;

  // When the batch starts, and when classes are held.
  const b = batchStatus(course.startDate);
  const startLine = course.startDate && b.date !== "Starting soon" ? `${b.label}: ${b.date}` : x.heroCard?.title || "Starting soon";
  const schedule = x.heroCard?.text || course.batchInfo || "";

  // UPI shows only when a UPI ID is set and the course has a rupee price.
  const upi = upiSettings();
  const code = enrolmentCode(slug);
  // Payment note in plain letters (some UPI apps drop accents): "Lalita Sahasranama LALITA-A7K3".
  const plainTitle = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w &-]/g, "").trim().slice(0, 40);
  const link = upi.enabled && payable ? upiLink({ vpa: upi.vpa, name: upi.name, amount: price, note: `${plainTitle} ${code}` }) : "";

  return (
    <div className={`${cormorant.variable} ${inter.variable} ${tiro.variable}`}>
      <EnrollCheckout
        slug={slug}
        title={title}
        price={price}
        feeType={course.feeType}
        payable={payable}
        startLine={startLine}
        schedule={schedule}
        child={isChildCourse(slug)}
        upi={link ? { link, qr: qrSvg(link), vpa: upi.vpa, code } : null}
      />
    </div>
  );
}
