import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { approveUpiEnrollment, rejectUpiEnrollment } from "@/services/enrollmentService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin only: approve or reject a pending UPI enrolment after checking the bank app. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const action = body?.action;
  if (action !== "approve" && action !== "reject") return NextResponse.json({ error: "Choose approve or reject" }, { status: 400 });
  try {
    const r = action === "approve" ? await approveUpiEnrollment(id) : await rejectUpiEnrollment(id);
    if (!r) return NextResponse.json({ error: "This enrolment was already handled, or is not a pending UPI payment." }, { status: 409 });
    return NextResponse.json({ ok: true, status: r.status, emailed: Boolean(r.emailsSentAt) });
  } catch (err) {
    console.error("UPI review failed:", err);
    return NextResponse.json({ error: "Could not save. Please try again." }, { status: 500 });
  }
}
