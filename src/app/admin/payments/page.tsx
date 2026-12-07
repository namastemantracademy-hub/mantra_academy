"use client";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { getJSON, courseName, rupees, dateTime, waNumber, waText, WA_MESSAGES, type AdminEnrollment } from "@/lib/admin-data";

type Show = "upi" | "paid" | "unfinished" | "all";
const STATUS_LABEL: Record<string, string> = { paid: "Paid", created: "Not finished", failed: "Failed", pending: "UPI · to check", rejected: "UPI · rejected" };

export default function PaymentsPage() {
  const [rows, setRows] = useState<AdminEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState<Show>("paid");
  const [course, setCourse] = useState("all");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState("");
  const [msg, setMsg] = useState("");
  // "Are you sure?" shown on the card itself (pop-up questions are blocked in some browsers).
  const [ask, setAsk] = useState<{ id: string; action: "approve" | "reject" } | null>(null);

  // UPI: approve only after you see the payment (amount + UPI reference) in your bank app.
  const review = async (r: AdminEnrollment, action: "approve" | "reject") => {
    setBusyId(r._id); setMsg("");
    try {
      const res = await fetch(`/api/admin/enrollments/${r._id}/review`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d?.error || "Could not save");
      setRows((all) => all.map((x) => (x._id === r._id ? { ...x, status: d.status, paidAt: d.status === "paid" ? new Date().toISOString() : x.paidAt } : x)));
      const who = r.name;
      setMsg(action === "approve"
        ? (d.emailed ? `Approved. Confirmation email sent to ${who}.` : `Approved and marked paid. The email could not be sent, so please message ${who} on WhatsApp.`)
        : (d.emailed ? `Rejected. ${who} was emailed and asked to contact you on WhatsApp.` : `Rejected. The email could not be sent, so please message ${who} on WhatsApp.`));
    } catch (e: any) {
      setMsg(e?.message || "Could not save. Try again.");
    } finally {
      setBusyId("");
      setAsk(null);
    }
  };

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("show");
    if (s === "unfinished" || s === "all" || s === "upi") setShow(s);
    getJSON<AdminEnrollment[]>("/api/admin/enrollments", []).then((r) => { setRows(r); setLoading(false); });
  }, []);

  const courses = useMemo(() => Array.from(new Set(rows.map((r) => r.courseSlug))), [rows]);
  const list = rows.filter((r) =>
    (show === "all" || (show === "paid" ? r.status === "paid" : show === "upi" ? r.status === "pending" : r.status === "created" || r.status === "failed")) &&
    (course === "all" || r.courseSlug === course) &&
    (!q.trim() || `${r.name} ${r.email} ${r.phone} ${r.razorpayPaymentId || ""} ${r.upiUtr || ""} ${r.upiCode || ""}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const upiCount = rows.filter((r) => r.status === "pending").length;
  const total = list.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0);

  const downloadCSV = () => {
    const head = ["Name", "Phone", "Email", "Course", "Amount (₹)", "Status", "Date", "Payment ID / UPI reference", "Order ID"];
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = list.map((r) => [
      r.name, r.phone, r.email, courseName(r.courseSlug, r.courseTitle), String(Math.round(r.amount / 100)),
      STATUS_LABEL[r.status] || r.status, dateTime(r.paidAt || r.createdAt), r.razorpayPaymentId || r.upiUtr || "", r.razorpayOrderId,
    ].map(esc).join(","));
    const blob = new Blob(["﻿" + [head.map(esc).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mantra-academy-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="adm-page">
      <h1 className="adm-h1">Students &amp; payments</h1>
      <p className="adm-sub">Everyone who enrolled through the website. Tap a number to call or WhatsApp, or “Confirm seat” to send a ready-made welcome message.</p>

      <div className="adm-toolbar">
        <div className="adm-seg" role="tablist" aria-label="Show">
          {(["upi", "paid", "unfinished", "all"] as Show[]).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={show === s} className={show === s ? "on o" : ""} onClick={() => setShow(s)}>
              {s === "upi" ? `UPI to check${upiCount ? ` (${upiCount})` : ""}` : s === "paid" ? "Paid" : s === "unfinished" ? "Not finished" : "All"}
            </button>
          ))}
        </div>
        <select value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Course">
          <option value="all">All courses</option>
          {courses.map((s) => <option key={s} value={s}>{courseName(s, rows.find((r) => r.courseSlug === s)?.courseTitle)}</option>)}
        </select>
        <input type="search" placeholder="Search name, phone, email…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <button type="button" className="adm-btn sec" onClick={downloadCSV} disabled={!list.length}><Download className="h-4 w-4" />Download Excel (CSV)</button>
      </div>

      <p className="adm-muted" style={{ marginBottom: 12 }}>
        {loading ? "Loading…" : `${list.length} ${list.length === 1 ? "entry" : "entries"}${total ? ` · ${rupees(total)} received` : ""}`}
        {show === "unfinished" && !loading && " · these people opened the payment window but didn’t pay"}
        {show === "upi" && !loading && " · find each UTR (or the enrolment code in the payment note) in your bank app, then Approve. Nothing is marked paid until you do."}
      </p>
      {msg && <div className="adm-card" role="status" style={{ marginBottom: 12 }}>{msg}</div>}

      <div className="adm-plist">
        {!loading && list.length === 0 && <div className="adm-card adm-muted">Nothing here yet.</div>}
        {list.map((r) => (
          <div className="adm-pcard" key={r._id}>
            <div className="top"><b>{r.name}</b><span className="amt">{rupees(r.amount)}</span></div>
            <div className="adm-muted">
              {courseName(r.courseSlug, r.courseTitle)} · {dateTime(r.paidAt || r.createdAt)} ·{" "}
              <span className={`adm-pill ${r.status}`}>{STATUS_LABEL[r.status] || r.status}</span>
              {r.source === "google-form" && <> · <span className="adm-pill created" title="Registered on the Google Form and paid outside the website">Google Form · paid outside website</span></>}
            </div>
            <div className="adm-muted" style={{ wordBreak: "break-all" }}>{r.email}{r.razorpayPaymentId ? ` · ${r.razorpayPaymentId}` : ""}{r.country ? ` · ${r.country}` : ""}</div>
            {r.method === "upi" && (
              <div className="adm-muted">UTR <b style={{ letterSpacing: ".06em" }}>{r.upiUtr}</b> · code {r.upiCode}</div>
            )}
            {r.status === "pending" && (ask?.id === r._id ? (
              <div className="adm-card" role="alertdialog" aria-label="Please confirm" style={{ marginTop: 10, background: ask.action === "approve" ? "#eef7f0" : "#fbefed" }}>
                {ask.action === "approve" ? (
                  <p style={{ margin: "0 0 10px" }}><b>Approve {rupees(r.amount)} from {r.name}?</b><br />Only if you can see UTR <b>{r.upiUtr}</b> in your bank app. {r.name.split(" ")[0]} will get the confirmation email.</p>
                ) : (
                  <p style={{ margin: "0 0 10px" }}><b>Reject {r.name}’s payment?</b><br />{r.name.split(" ")[0]} will get a polite email asking them to contact you on WhatsApp.</p>
                )}
                <div className="acts">
                  <button type="button" className="adm-btn" disabled={busyId === r._id} onClick={() => review(r, ask.action)}>
                    {busyId === r._id ? "Saving…" : ask.action === "approve" ? "Yes, approve" : "Yes, reject"}
                  </button>
                  <button type="button" className="adm-btn sec" disabled={busyId === r._id} onClick={() => setAsk(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="acts">
                <button type="button" className="adm-btn" onClick={() => { setAsk({ id: r._id, action: "approve" }); setMsg(""); }}>✓ Approve — I see it in my bank</button>
                <button type="button" className="adm-btn sec" onClick={() => { setAsk({ id: r._id, action: "reject" }); setMsg(""); }}>Reject</button>
              </div>
            ))}
            <div className="acts">
              <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}>📞 {r.phone}</a>
              <a href={`https://wa.me/${waNumber(r.phone)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              {r.status === "paid" && (
                <a href={waText(r.phone, WA_MESSAGES.seatConfirmed(r.name, courseName(r.courseSlug, r.courseTitle)))} target="_blank" rel="noopener noreferrer" title="Opens WhatsApp with a seat-confirmed message">💬 Confirm seat</a>
              )}
              <a href={`mailto:${r.email}`}>Email</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
