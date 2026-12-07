import connectToDatabase from "@/lib/mongodb";
import { Enrollment, IEnrollment } from "@/models/enrollment";
import { sendEnrollmentEmails, sendUpiRejectedEmail } from "@/lib/email";

// Marks an order as paid. Both the checkout verify route and the webhook call
// this; whichever arrives first flips the status and sends the emails, so a
// student is never recorded or emailed twice.
export async function markEnrollmentPaid(
  orderId: string,
  paymentId: string,
  source: "checkout" | "webhook"
): Promise<IEnrollment | null> {
  await connectToDatabase();

  const updated = await Enrollment.findOneAndUpdate(
    { razorpayOrderId: orderId, status: { $ne: "paid" } },
    { $set: { status: "paid", razorpayPaymentId: paymentId, paidAt: new Date(), confirmedBy: source } },
    { new: true }
  );

  if (!updated) {
    // Already paid (or unknown order) — return whatever exists, send nothing.
    return Enrollment.findOne({ razorpayOrderId: orderId });
  }

  try {
    const sent = await sendEnrollmentEmails(updated);
    if (sent) {
      updated.emailsSentAt = new Date();
      await updated.save();
    }
  } catch (err) {
    // A mail problem must never undo a successful payment.
    console.error("sendEnrollmentEmails error:", err);
  }
  return updated;
}

export async function markEnrollmentFailed(orderId: string): Promise<void> {
  await connectToDatabase();
  await Enrollment.updateOne({ razorpayOrderId: orderId, status: "created" }, { $set: { status: "failed" } });
}

// ---- UPI (direct) ----
// A person must approve every UPI payment: nothing here marks one paid on its own.

/** Admin pressed Approve: pending → paid, then the usual confirmation email (no second admin alert). */
export async function approveUpiEnrollment(id: string): Promise<{ doc: IEnrollment; emailed: boolean } | null> {
  await connectToDatabase();
  const updated = await Enrollment.findOneAndUpdate(
    { _id: id, method: "upi", status: "pending" },
    { $set: { status: "paid", paidAt: new Date(), confirmedBy: "admin", reviewedAt: new Date() } },
    { new: true }
  );
  if (!updated) return null;
  let emailed = false;
  try {
    emailed = await sendEnrollmentEmails(updated, { notifyAdmin: false });
    if (emailed) {
      updated.emailsSentAt = new Date();
      await updated.save();
    }
  } catch (err) {
    console.error("UPI approve email error:", err);
  }
  return { doc: updated, emailed };
}

/** Admin pressed Reject: pending → rejected, then a polite email asking them to contact us. */
export async function rejectUpiEnrollment(id: string): Promise<{ doc: IEnrollment; emailed: boolean } | null> {
  await connectToDatabase();
  const updated = await Enrollment.findOneAndUpdate(
    { _id: id, method: "upi", status: "pending" },
    { $set: { status: "rejected", reviewedAt: new Date() } },
    { new: true }
  );
  if (!updated) return null;
  let emailed = false;
  try {
    emailed = await sendUpiRejectedEmail(updated);
  } catch (err) {
    console.error("UPI reject email error:", err);
  }
  return { doc: updated, emailed };
}
