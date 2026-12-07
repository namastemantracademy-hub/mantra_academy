import { NextResponse } from "next/server";
import { z } from "zod";
import connectToDatabase from "@/lib/mongodb";
import { Course } from "@/models/course";
import { Enrollment } from "@/models/enrollment";
import { normalizeFeeType } from "@/lib/fees";
import { consentBody, consentRecord, guardianProblem } from "@/lib/consent";
import { isHiddenCourse } from "@/lib/course-experience";
import { sendUpiReceivedEmails } from "@/lib/email";
import { CODE_RE, UTR_RE, enrolmentCode, upiSettings } from "@/lib/upi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  slug: z.string().trim().min(1).max(200),
  name: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().email("Enter a valid email").max(200),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid WhatsApp number"),
  country: z.string().trim().max(60).optional(),
  utr: z.string().trim().regex(UTR_RE, "The UPI reference number has exactly 12 digits."),
  code: z.string().trim().max(20).optional(),
  ...consentBody,
});

// A student paid by UPI and typed their UPI reference (UTR). We save it as "pending verification".
// It is never marked paid here: an admin checks the bank app and approves it.
// The amount always comes from the course record, never from the browser.
export async function POST(req: Request) {
  const upi = upiSettings();
  if (!upi.enabled) return NextResponse.json({ error: "UPI payment is not available right now. Please pay by card." }, { status: 400 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid details" }, { status: 400 });
  const { slug, name, email, phone, country, utr, guardian } = parsed.data;
  const gp = guardianProblem(slug, guardian);
  if (gp) return NextResponse.json({ error: gp }, { status: 400 });

  try {
    await connectToDatabase();
    if (isHiddenCourse(slug)) return NextResponse.json({ error: "Course not found" }, { status: 404 });
    const course: any = await Course.findOne({ slug }).lean();
    if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
    const amount = Math.round(Number(course.price) * 100); // rupees → paise
    if (!Number.isFinite(amount) || amount < 100) return NextResponse.json({ error: "This course is not open for online payment yet" }, { status: 400 });

    // The same UPI reference can be used only once.
    if (await Enrollment.exists({ upiUtr: utr })) {
      return NextResponse.json({ error: "This UPI reference number has already been used for an enrolment. Please check the number, or message us on WhatsApp." }, { status: 409 });
    }
    // Light protection against repeated submissions.
    const recent = await Enrollment.countDocuments({ method: "upi", email: email.toLowerCase(), createdAt: { $gt: new Date(Date.now() - 60 * 60 * 1000) } });
    if (recent >= 3) return NextResponse.json({ error: "We've already received your enrolment. We'll confirm it soon." }, { status: 429 });

    let code = parsed.data.code && CODE_RE.test(parsed.data.code) ? parsed.data.code : enrolmentCode(slug);
    if (await Enrollment.exists({ razorpayOrderId: `upi_${code}` })) code = enrolmentCode(slug);

    const enrollment = await Enrollment.create({
      courseSlug: slug,
      courseTitle: course.title,
      feeType: normalizeFeeType(course.feeType),
      name,
      email,
      phone,
      country,
      amount,
      currency: "INR",
      razorpayOrderId: `upi_${code}`,
      method: "upi",
      upiUtr: utr,
      upiCode: code,
      status: "pending",
      source: "website",
      consent: consentRecord(slug, guardian),
    });

    try {
      if (await sendUpiReceivedEmails(enrollment)) {
        enrollment.emailsSentAt = new Date();
        await enrollment.save();
      }
    } catch (err) {
      console.error("UPI received emails error:", err);
    }

    return NextResponse.json({ ok: true, code, utr, amount, email: enrollment.email });
  } catch (err: any) {
    if (err?.code === 11000) {
      return NextResponse.json({ error: "This UPI reference number has already been used for an enrolment. Please check the number, or message us on WhatsApp." }, { status: 409 });
    }
    console.error("UPI enrolment failed:", err);
    return NextResponse.json({ error: "Could not save your enrolment. Please try again in a moment." }, { status: 500 });
  }
}
