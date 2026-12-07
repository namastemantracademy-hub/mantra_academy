import mongoose, { Schema, Document } from "mongoose";
import { consentSchemaDef } from "@/lib/consent";

// One record per Razorpay order. It starts as "created" when the student
// opens checkout and becomes "paid" once the payment signature (or the
// Razorpay webhook) confirms it.
// UPI (direct, no gateway): the record starts as "pending" with the student's UPI reference (UTR).
// It becomes "paid" only when an admin checks the bank app and presses Approve ("rejected" if not found).
// UPI records use razorpayOrderId "upi_<enrolment code>" so the existing unique index still holds.
export interface IEnrollment extends Document {
  courseSlug: string;
  courseTitle: string;
  feeType: "registration" | "full";
  name: string;
  email: string;
  phone: string;
  amount: number; // in paise (₹1 = 100 paise), exactly as sent to Razorpay
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  status: "created" | "paid" | "failed" | "pending" | "rejected";
  paidAt?: Date;
  confirmedBy?: "checkout" | "webhook" | "admin";
  /** How they paid: Razorpay (default, older records have no value) or direct UPI. */
  method?: "razorpay" | "upi";
  /** UPI only: the 12-digit UPI reference (UTR) the student typed, and the code in the payment note. */
  upiUtr?: string;
  upiCode?: string;
  country?: string;
  /** UPI only: when an admin approved or rejected it. */
  reviewedAt?: Date;
  emailsSentAt?: Date;
  /** Where the record came from. "google-form": registered on our old Google Form and paid outside the website. */
  source?: "website" | "google-form";
  /** Proof of consent (DPDP Act): when they ticked the box, and which policy version. */
  consent?: { agreedAt?: Date; version?: string; guardian?: boolean };
  createdAt: Date;
  updatedAt: Date;
}

const EnrollmentSchema = new Schema<IEnrollment>(
  {
    courseSlug: { type: String, required: true, index: true },
    courseTitle: { type: String, required: true },
    feeType: { type: String, enum: ["registration", "full"], default: "registration" },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true, default: "INR" },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, index: true, sparse: true },
    status: { type: String, enum: ["created", "paid", "failed", "pending", "rejected"], default: "created", index: true },
    paidAt: Date,
    confirmedBy: { type: String, enum: ["checkout", "webhook", "admin"] },
    method: { type: String, enum: ["razorpay", "upi"] },
    upiUtr: { type: String, trim: true, unique: true, sparse: true },
    upiCode: { type: String, trim: true },
    country: { type: String, trim: true },
    reviewedAt: Date,
    emailsSentAt: Date,
    source: { type: String, enum: ["website", "google-form"] },
    consent: consentSchemaDef,
  },
  { timestamps: true }
);

export const Enrollment =
  (mongoose.models.Enrollment as mongoose.Model<IEnrollment>) ||
  mongoose.model<IEnrollment>("Enrollment", EnrollmentSchema);
