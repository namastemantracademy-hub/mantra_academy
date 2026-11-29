"use client";

import Link from "next/link";
import { CalendarDays, Megaphone, FileText, MessageSquare, ExternalLink } from "lucide-react";
import { courseName, rupees, dateTime, shortDate } from "@/lib/admin-data";
import { useAdminSummary } from "@/lib/admin-summary";
import { getCourseExperience } from "@/lib/course-experience";

const DAY = 86400000;
const RAZORPAY_PAGES = "https://dashboard.razorpay.com/app/paymentpages";
// USA batch dates (Śrī Rudram).
const USA_EARLY_BIRD_ENDS = new Date("2026-12-16T00:00:00+05:30").getTime();
const USA_STARTS = new Date("2027-01-06T00:00:00+05:30").getTime();

const initials = (name: string) => (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

export default function TodayPage() {
  const { loading, courses, pays, waiting, newReqs, todos } = useAdminSummary();

  const paid = pays.filter((p) => p.status === "paid");
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const when = (p: { paidAt?: string; createdAt: string }) => new Date(p.paidAt || p.createdAt).getTime();
  const thisMonth = paid.filter((p) => when(p) >= monthStart);
  const thisWeek = paid.filter((p) => when(p) >= Date.now() - 7 * DAY);
  const hello = now.getHours() < 12 ? "Good morning" : now.getHours() < 17 ? "Good afternoon" : "Good evening";
  const n = (v: number | string) => (loading ? "…" : v);

  const usaCourse = courses.find((c) => getCourseExperience(c.slug).usaBatch);
  const usa = usaCourse ? getCourseExperience(usaCourse.slug).usaBatch : undefined;
  const t = Date.now();
  const usaNote = !usa || t > USA_STARTS ? null : t < USA_EARLY_BIRD_ENDS
    ? { tone: "", text: <><b>USA batch:</b> free masterclass {usa.masterclass.label.replace(/^Join the free masterclass · /, "")}. Early-bird price $300 ends 15 Dec.</> }
    : { tone: "warn", text: <><b>USA batch:</b> the early-bird price has ended — remove the $300 option on your Razorpay page, and ask for it to be removed from the website.</> };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">{hello}, Ācārya 🙏</h1>
          <p className="adm-sub">{now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · here’s what’s happening at Mantra Academy</p>
        </div>
        <div className="adm-head-btns">
          <a className="adm-btn sec" href="/" target="_blank" rel="noopener noreferrer">View website <ExternalLink className="h-4 w-4" /></a>
          <Link className="adm-btn pri" href="/admin/announcements">+ Add announcement</Link>
        </div>
      </div>

      <div className="adm-stats">
        <Link className="adm-stat gold" href="/admin/payments"><small>Received this month</small><b>{n(rupees(thisMonth.reduce((s, p) => s + p.amount, 0)))}</b><span>{n(thisMonth.length)} payment{thisMonth.length === 1 ? "" : "s"} on the website</span></Link>
        <Link className="adm-stat" href="/admin/payments"><small>New students this month</small><b>{n(thisMonth.length)}</b><span className={thisWeek.length ? "up" : ""}>{thisWeek.length ? `▲ ${thisWeek.length} this week` : "none this week yet"}</span></Link>
        <Link className="adm-stat" href="/admin/waitlist"><small>Waiting on waitlist</small><b>{n(waiting.length)}</b><span>not yet told</span></Link>
        <Link className="adm-stat" href="/admin/personal"><small>Personal 1:1 requests</small><b>{n(newReqs)}</b><span>{newReqs ? "new · reply today" : "all answered"}</span></Link>
      </div>

      <div className="adm-grid2">
        <div className="adm-card">
          <h2 className="adm-h2">Needs you today {!loading && todos.length > 0 && <span className="adm-count">{todos.length}</span>}</h2>
          {loading ? <p className="adm-muted">Loading…</p> : todos.length === 0 ? (
            <div className="adm-todo"><span className="adm-dot green" /><p>All set — nothing needs your attention right now.</p></div>
          ) : todos.map((td, i) => (
            <div className="adm-todo" key={i}>
              <span className={`adm-dot ${td.tone}`} />
              <p>{td.html.map((h, j) => (h.strong ? <b key={j}>{h.strong}</b> : <span key={j}>{h.text}</span>))}</p>
              <Link className="adm-todo-go" href={td.href}>{td.cta} →</Link>
            </div>
          ))}
          {usaNote && (
            <div className={`adm-remind ${usaNote.tone}`}>
              <span className="ic" aria-hidden>🇺🇸</span>
              <p>{usaNote.text}<small>USA payments are in your Razorpay Dashboard, not here.</small></p>
              <a className="adm-btn dark" href={RAZORPAY_PAGES} target="_blank" rel="noopener noreferrer">Razorpay <ExternalLink className="h-4 w-4" /></a>
            </div>
          )}
        </div>

        <div className="adm-card">
          <h2 className="adm-h2">Latest payments</h2>
          {loading ? <p className="adm-muted">Loading…</p> : paid.length === 0 ? <p className="adm-muted">No payments yet.</p> : paid.slice(0, 5).map((p) => (
            <div className="adm-prow" key={p._id}>
              <span className="adm-av" aria-hidden>{initials(p.name)}</span>
              <div className="m"><b>{p.name}</b><small>{courseName(p.courseSlug, p.courseTitle)} · {dateTime(p.paidAt || p.createdAt)}</small></div>
              <span className="amt">{rupees(p.amount)}</span>
            </div>
          ))}
          {paid.length > 0 && <div style={{ marginTop: 12 }}><Link className="adm-btn sec" href="/admin/payments">All students →</Link></div>}
        </div>
      </div>

      <div className="adm-card adm-mt">
        <div className="adm-h2row"><h2 className="adm-h2">Batches at a glance</h2><Link className="adm-btn sec" href="/admin/courses">Manage courses →</Link></div>
        {loading ? <p className="adm-muted">Loading…</p> : (
          <div className="adm-batches">
            <div className="adm-brow head"><span>Course</span><span>Registrations</span><span>Starts</span><span>Students</span><span /></div>
            {courses.flatMap((c) => {
              const x = getCourseExperience(c.slug);
              const open = c.registrationsOpen !== false;
              const people = waiting.filter((w) => w.courseSlug === c.slug).length;
              const recent = paid.filter((p) => p.courseSlug === c.slug && when(p) >= Date.now() - 30 * DAY).length;
              const start = c.startDate ? new Date(c.startDate).getTime() : NaN;
              const dateOk = !isNaN(start) && start >= Date.now() - 21 * DAY;
              const rows = [
                <div className="adm-brow" key={c.slug}>
                  <div className="n"><b>{courseName(c.slug, c.title)}</b><small>₹{Number(c.price || 0).toLocaleString("en-IN")}{x.usd ? ` · US$${x.usd}` : ""}{x.usaBatch ? " · IST" : ""}</small></div>
                  <div><span className={`adm-pill ${open ? "open" : "wait"}`}>{open ? "Open" : "Waitlist"}</span></div>
                  <div>{dateOk ? <span className="adm-date">{shortDate(c.startDate)}</span> : <Link className="adm-date miss" href="/admin/courses">＋ Set date</Link>}</div>
                  <div className="adm-muted">{[people ? `${people} waiting` : "", recent ? `${recent} paid (30 days)` : ""].filter(Boolean).join(" · ") || "—"}</div>
                  <a className="adm-link-sm" href={`/courses/${c.slug}`} target="_blank" rel="noopener noreferrer">Page ↗</a>
                </div>,
              ];
              if (x.usaBatch) {
                rows.push(
                  <div className="adm-brow" key={c.slug + "-usa"}>
                    <div className="n"><b>{courseName(c.slug, c.title)} · USA</b><small>{x.usaBatch.price}{x.usaBatch.per} · Tue &amp; Thu ET</small></div>
                    <div><span className="adm-pill usa">Razorpay page</span></div>
                    <div><span className="adm-date">{x.usaBatch.start.replace(/^Starts (Tue )?/, "")}</span></div>
                    <div className="adm-muted">groups of 8 · <a className="adm-link-sm" href={RAZORPAY_PAGES} target="_blank" rel="noopener noreferrer">see Razorpay ↗</a></div>
                    <a className="adm-link-sm" href={x.usaBatch.page} target="_blank" rel="noopener noreferrer">Page ↗</a>
                  </div>,
                );
              }
              return rows;
            })}
          </div>
        )}
      </div>

      <div className="adm-card adm-mt">
        <h2 className="adm-h2">Quick actions</h2>
        <div className="adm-quick">
          <Link className="adm-qbtn" href="/admin/courses"><CalendarDays className="h-5 w-5" />Set batch dates</Link>
          <Link className="adm-qbtn" href="/admin/announcements"><Megaphone className="h-5 w-5" />Add announcement</Link>
          <Link className="adm-qbtn" href="/admin/blog"><FileText className="h-5 w-5" />Write article</Link>
          <Link className="adm-qbtn" href="/admin/testimonies"><MessageSquare className="h-5 w-5" />Add review</Link>
        </div>
      </div>
    </div>
  );
}
