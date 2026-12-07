import nodemailer, { type Transporter } from "nodemailer";
import type { IEnrollment } from "@/models/enrollment";
import { feeNote, feeReceiptSuffix } from "@/lib/fees";

// Sends mail through Gmail using an App Password (not the normal Gmail password).
// GMAIL_USER          the Gmail address that sends the mail
// GMAIL_APP_PASSWORD  16-character App Password from Google Account > Security
// ADMIN_NOTIFY_EMAIL  where enrollment alerts go (defaults to GMAIL_USER)

let transporter: Transporter | null = null;

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  }
  return transporter;
}

function escapeHtml(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatAmount(e: IEnrollment): string {
  const rupees = (e.amount / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return `₹${rupees} ${feeReceiptSuffix(e.feeType)}`;
}

function shell(inner: string): string {
  return `<div style="font-family:Georgia,'Times New Roman',serif;max-width:560px;margin:0 auto;padding:24px;background:#FBF7EF;color:#2A2018;border-radius:12px">
<p style="font-size:20px;margin:0 0 16px;color:#8A3B0F">Mantra Academy</p>
${inner}
<p style="font-size:13px;color:#6B5B4B;margin-top:24px">Mantra Academy · mantracademy.in</p>
</div>`;
}

/** Payment confirmed (Razorpay, or UPI after an admin approves it). For UPI the admin already had an alert, so notifyAdmin is off. */
export async function sendEnrollmentEmails(e: IEnrollment, { notifyAdmin = true }: { notifyAdmin?: boolean } = {}): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.warn("Email not sent: GMAIL_USER / GMAIL_APP_PASSWORD are not set");
    return false;
  }
  const from = `"Mantra Academy" <${process.env.GMAIL_USER}>`;
  const adminTo = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER!;
  const name = escapeHtml(e.name);
  const course = escapeHtml(e.courseTitle);
  const isUpi = e.method === "upi";
  const paymentId = escapeHtml((isUpi ? e.upiUtr : e.razorpayPaymentId) || "");
  const paymentLabel = isUpi ? "UTR (UPI reference)" : "Payment ID";
  const amount = escapeHtml(formatAmount(e));

  const studentHtml = shell(`
<p>Namaste ${name},</p>
<p>Thank you for enrolling in <b>${course}</b>. Your payment was received.</p>
<table style="font-size:14px;margin:12px 0">
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Course</td><td>${course}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Amount</td><td>${amount}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">${paymentLabel}</td><td>${paymentId}</td></tr>
</table>
<p style="font-size:14px;color:#6B5B4B">${escapeHtml(feeNote(e.feeType))}</p>
<p><b>Next steps</b></p>
<ol style="padding-left:18px">
<li>We will contact you on WhatsApp or email within 24 hours with your class link and batch details.</li>
<li>Keep this email as your payment receipt.</li>
<li>Questions? Reply to this email.</li>
</ol>`);

  const adminHtml = shell(`
<p><b>New enrollment</b></p>
<table style="font-size:14px">
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Course</td><td>${course}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Name</td><td>${name}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Email</td><td>${escapeHtml(e.email)}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Phone</td><td>${escapeHtml(e.phone)}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Amount</td><td>${amount}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Payment ID</td><td>${paymentId}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">Order ID</td><td>${escapeHtml(e.razorpayOrderId)}</td></tr>
</table>`);

  const results = await Promise.allSettled([
    t.sendMail({ from, to: e.email, replyTo: adminTo, subject: `Enrollment confirmed: ${e.courseTitle}`, html: studentHtml }),
    ...(notifyAdmin ? [t.sendMail({ from, to: adminTo, replyTo: e.email, subject: `New enrollment: ${e.courseTitle} — ${e.name}`, html: adminHtml })] : []),
  ]);
  results.forEach((r) => {
    if (r.status === "rejected") console.error("Enrollment email failed:", r.reason);
  });
  return results.every((r) => r.status === "fulfilled");
}

// ---- UPI (direct) ----
const CONTACT_WHATSAPP = "+91 91087 87550";
const row = (label: string, value: string) => `<tr><td style="padding:2px 12px 2px 0;color:#6B5B4B">${label}</td><td>${value}</td></tr>`;
const rupeesOf = (e: IEnrollment) => `₹${(e.amount / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** UPI enrolment saved as "pending": tell the student we're checking, and alert the admin to verify the UTR. */
export async function sendUpiReceivedEmails(e: IEnrollment): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.warn("UPI emails skipped: GMAIL_USER / GMAIL_APP_PASSWORD not set");
    return false;
  }
  const from = `"Mantra Academy" <${process.env.GMAIL_USER}>`;
  const adminTo = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER!;
  const first = escapeHtml(String(e.name).split(" ")[0]);
  const course = escapeHtml(e.courseTitle);
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://www.mantracademy.in";
  const studentHtml = shell(`
<p>Namaste ${first},</p>
<p>We've received your enrolment for <b>${course}</b>. We'll confirm within 24 hours once your payment is verified.</p>
<table style="font-size:14px;margin:12px 0">
${row("Amount", escapeHtml(rupeesOf(e)) + " via UPI")}
${row("UTR (UPI reference)", escapeHtml(e.upiUtr || ""))}
${row("Enrolment code", escapeHtml(e.upiCode || ""))}
</table>
<p>Your confirmation email will include the WhatsApp group link and class details.</p>
<p style="font-size:14px;color:#6B5B4B">Questions? Reply to this email or message us on WhatsApp at ${CONTACT_WHATSAPP}, mentioning your enrolment code.</p>`);
  const adminHtml = shell(`
<p><b>UPI payment to verify</b></p>
<p>Check your bank app for this UPI reference, then press Approve or Reject in Admin.</p>
<table style="font-size:14px">
${row("Name", escapeHtml(e.name))}
${row("Course", course)}
${row("Amount", escapeHtml(rupeesOf(e)))}
${row("UPI reference (UTR)", `<b>${escapeHtml(e.upiUtr || "")}</b>`)}
${row("Enrolment code", escapeHtml(e.upiCode || ""))}
${row("Email", escapeHtml(e.email))}
${row("WhatsApp", escapeHtml(e.phone))}
${row("Country", escapeHtml(e.country || ""))}
</table>
<p><a href="${site}/admin/payments?show=upi" style="color:#8A3B0F">Open Admin → Students &amp; payments → UPI to check</a></p>`);
  const results = await Promise.allSettled([
    t.sendMail({ from, to: e.email, replyTo: adminTo, subject: `Enrolment received: ${e.courseTitle}`, html: studentHtml }),
    t.sendMail({ from, to: adminTo, replyTo: e.email, subject: `UPI to verify: ${rupeesOf(e)} · ${e.courseTitle} — ${e.name} · UTR ${e.upiUtr}`, html: adminHtml }),
  ]);
  results.forEach((r) => { if (r.status === "rejected") console.error("UPI received email failed:", r.reason); });
  return results.every((r) => r.status === "fulfilled");
}

/** Admin could not find the UPI payment: a polite note asking the student to contact us. */
export async function sendUpiRejectedEmail(e: IEnrollment): Promise<boolean> {
  const t = getTransporter();
  if (!t) return false;
  const from = `"Mantra Academy" <${process.env.GMAIL_USER}>`;
  const adminTo = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER!;
  const first = escapeHtml(String(e.name).split(" ")[0]);
  const wa = `https://wa.me/${CONTACT_WHATSAPP.replace(/\D/g, "")}`;
  try {
    await t.sendMail({
      from, to: e.email, replyTo: adminTo,
      subject: `About your enrolment: ${e.courseTitle}`,
      html: shell(`
<p>Namaste ${first},</p>
<p>Thank you for enrolling in <b>${escapeHtml(e.courseTitle)}</b>. We couldn't match your UPI payment yet (UTR <b>${escapeHtml(e.upiUtr || "")}</b>).</p>
<p>This is usually a small mix-up, such as a mistyped reference number. Please message us on WhatsApp at <a href="${wa}" style="color:#8A3B0F">${CONTACT_WHATSAPP}</a> with a screenshot of your payment and your enrolment code <b>${escapeHtml(e.upiCode || "")}</b>, and we'll sort it out quickly.</p>
<p>With regards,<br>Mantra Academy</p>`),
    });
    return true;
  } catch (err) {
    console.error("UPI rejected email failed:", err);
    return false;
  }
}

// ---- Waitlist ----
export async function sendWaitlistEmails(w: { name: string; email: string; phone: string; courseTitle: string; note?: string }): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.warn("Waitlist emails skipped: GMAIL_USER / GMAIL_APP_PASSWORD not set");
    return false;
  }
  const from = `Mantra Academy <${process.env.GMAIL_USER}>`;
  const adminTo = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER!;
  const first = escapeHtml(String(w.name).split(" ")[0]);
  const course = escapeHtml(w.courseTitle);
  try {
    await Promise.all([
      t.sendMail({
        from,
        to: w.email,
        subject: `You're on the waitlist — ${w.courseTitle}`,
        html: shell(`<p>Namaste ${first},</p>
<p>Thank you for your interest in <b>${course}</b>. You're on the waitlist.</p>
<p>As soon as the next batch opens, we'll write to you here and on WhatsApp with the dates, timings and a link to register — before we announce it publicly.</p>
<p>Questions? Just reply to this email.</p>`),
      }),
      t.sendMail({
        from,
        to: adminTo,
        replyTo: w.email,
        subject: `Waitlist: ${w.courseTitle} — ${w.name}`,
        html: shell(`<p><b>New waitlist sign-up</b></p>
<p>Course: ${course}<br>Name: ${escapeHtml(w.name)}<br>Email: ${escapeHtml(w.email)}<br>Phone / WhatsApp: ${escapeHtml(w.phone)}${w.note ? `<br>Note: ${escapeHtml(w.note)}` : ""}</p>
<p>See everyone in Admin → Waitlist.</p>`),
      }),
    ]);
    return true;
  } catch (err) {
    console.error("Waitlist email failed:", err);
    return false;
  }
}

export async function sendPersonalRequestEmails(r: {
  name: string; email: string; phone: string; courseTitle: string;
  country?: string; timezone?: string; preferredTimes?: string; note?: string;
}): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.warn("Personal request emails skipped: GMAIL_USER / GMAIL_APP_PASSWORD not set");
    return false;
  }
  const from = `Mantra Academy <${process.env.GMAIL_USER}>`;
  const adminTo = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER!;
  const first = escapeHtml(String(r.name).split(" ")[0]);
  const course = escapeHtml(r.courseTitle);
  const line = (label: string, v?: string) => (v ? `<br>${label}: ${escapeHtml(v)}` : "");
  try {
    await Promise.all([
      t.sendMail({
        from,
        to: r.email,
        subject: `Your personal class request — ${r.courseTitle}`,
        html: shell(`<p>Namaste ${first},</p>
<p>Thank you for asking about one-to-one classes for <b>${course}</b>.</p>
<p>We'll message you on WhatsApp within 24 hours to find a time slot that suits you. Once the slot is agreed, we'll send you a secure payment link for the first month.</p>
<p>Questions? Just reply to this email.</p>`),
      }),
      t.sendMail({
        from,
        to: adminTo,
        replyTo: r.email,
        subject: `Personal class request: ${r.courseTitle} — ${r.name}`,
        html: shell(`<p><b>New one-to-one class request</b></p>
<p>Course: ${course}<br>Name: ${escapeHtml(r.name)}<br>Email: ${escapeHtml(r.email)}<br>Phone / WhatsApp: ${escapeHtml(r.phone)}${line("Country", r.country)}${line("Time zone", r.timezone)}${line("Preferred days & times", r.preferredTimes)}${line("Note", r.note)}</p>
<p>See all requests in Admin → Personal requests.</p>`),
      }),
    ]);
    return true;
  } catch (err) {
    console.error("Personal request email failed:", err);
    return false;
  }
}
