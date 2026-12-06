"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Illus, IllustrationSprite } from "@/components/course/illustrations";
import { CourseCard } from "@/components/course/course-card";
import { PayEnrollDialog } from "@/components/pay-enroll-dialog";
import { WaitlistDialog } from "@/components/waitlist-dialog";
import { getCourseExperience } from "@/lib/course-experience";
import { resolveContent } from "@/lib/course-content";
import { PREF_READ, PREF_SIZE } from "@/lib/reading-prefs";
import type { Course } from "@/lib/initial-data";
import { useReveal } from "./sacred-home";
import { imageUrl, niceDate, type PostCard } from "./sacred-wisdom";
import "@/components/course/sacred-course.css";

const AUTHORS: Record<string, string> = {
  "karthik sharma": "Dr. Karthik Sharma",
  "dr karthik sharma": "Dr. Karthik Sharma",
  "dr. karthik sharma": "Dr. Karthik Sharma",
  "jyothi sharma": "Vid. Jyothi Sharma",
  "vid. jyothi sharma": "Vid. Jyothi Sharma",
};

/** "*word*" in a title → gold italic */
function Emph({ text }: { text: string }) {
  const parts = text.split(/\*([^*]+)\*/g);
  return <>{parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : <React.Fragment key={i}>{p}</React.Fragment>))}</>;
}

export type ArticleProps = {
  post: PostCard & { content?: string; course?: string };
  html: string;
  minutes: number;
  course?: Course | null;
  related: PostCard[];
};

const SITE = "https://www.mantracademy.in";

/** Copy text; falls back to the older way when the clipboard is blocked. */
async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try {
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    const ok = document.execCommand("copy"); t.remove(); return ok;
  } catch { return false; }
}

function Icon({ d, children }: { d?: string; children?: React.ReactNode }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{d ? <path d={d} /> : children}</svg>;
}

/** WhatsApp + copy link. */
function ShareButtons({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!(await copyText(url))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <>
      <a className="atool" href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noopener noreferrer">
        <Icon d="M4 20l1.3-3.9A8 8 0 1 1 8 19z M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.3-2-1-.8.8a4 4 0 0 1-2.4-2.4l.8-.8-1-2L9 9.5z" />WhatsApp
      </a>
      <button type="button" className="atool" onClick={copy} aria-live="polite">
        <Icon d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />{copied ? "Link copied" : "Copy link"}
      </button>
    </>
  );
}

export function SacredArticle({ post, html, minutes, course, related }: ArticleProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);
  const [paper, setPaper] = useState(false);
  const [size, setSize] = useState(1);

  // Read the saved choices (the inline script already applied them before paint).
  useEffect(() => {
    try {
      const d = document.documentElement;
      const r = localStorage.getItem(PREF_READ);
      const z = localStorage.getItem(PREF_SIZE);
      if (r === "paper") d.dataset.aread = "paper";
      if (z === "0" || z === "2") d.dataset.afs = z;
      setPaper(r === "paper");
      setSize(z === "0" ? 0 : z === "2" ? 2 : 1);
    } catch {}
  }, []);
  const togglePaper = () => {
    const next = !paper;
    setPaper(next);
    const d = document.documentElement;
    if (next) d.dataset.aread = "paper"; else delete d.dataset.aread;
    try { localStorage.setItem(PREF_READ, next ? "paper" : "night"); } catch {}
  };
  const changeSize = (delta: number) => {
    const next = Math.max(0, Math.min(2, size + delta));
    setSize(next);
    const d = document.documentElement;
    if (next === 1) delete d.dataset.afs; else d.dataset.afs = String(next);
    try { localStorage.setItem(PREF_SIZE, String(next)); } catch {}
  };

  // Copy button on each verse card.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const onClick = async (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest("[data-copy-verse]") as HTMLButtonElement | null;
      if (!btn) return;
      const card = btn.closest(".averse");
      if (!card) return;
      const part = (sel: string) => (card.querySelector(sel) as HTMLElement | null)?.innerText.trim() || "";
      const text = [part(".av-deva"), part(".av-tr"), part(".av-mean"), part("figcaption")].filter(Boolean).join("\n\n");
      if (!(await copyText(text))) return;
      const label = btn.querySelector("span");
      if (label) { label.textContent = "Copied"; setTimeout(() => { label.textContent = "Copy"; }, 1800); }
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, [html]);
  const [payFor, setPayFor] = useState<Course | null>(null);
  const [waitFor, setWaitFor] = useState<Course | null>(null);
  useReveal(rootRef);

  // Gold reading-progress bar: how far through the article text you are.
  useEffect(() => {
    const onScroll = () => {
      const el = bodyRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setProgress(Math.max(0, Math.min(1, (window.innerHeight * 0.4 - r.top) / (total > 0 ? total : 1))));
      setShowTop(window.scrollY > window.innerHeight * 1.5);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  const img = imageUrl(post.image);
  const author = post.author ? AUTHORS[post.author.trim().toLowerCase().replace(/\s+/g, " ")] || post.author.trim() : "";
  const date = niceDate(post.date || post.createdAt);
  const x = course ? getCourseExperience(course.slug) : null;
  const courseTitle = course && x ? resolveContent(course as any, x).title : "";
  const plainTitle = post.title.replace(/\*/g, "");
  const url = `${SITE}/blog/${post.slug}`;

  return (
    <div className="sacred home article" ref={rootRef}>
      <IllustrationSprite />
      <div className="aprogress" aria-hidden><span style={{ transform: `scaleX(${progress})` }} /></div>
      {payFor && <PayEnrollDialog open onOpenChange={(o) => !o && setPayFor(null)} slug={payFor.slug} title={courseTitle} price={payFor.price} feeType={payFor.feeType} />}
      {waitFor && <WaitlistDialog open onOpenChange={(o) => !o && setWaitFor(null)} slug={waitFor.slug} title={courseTitle} />}

      <div className="aread">
      <header className={`ahero${img ? "" : " noimg"}`}>
        <div className="wrap ahero-grid">
          <div className="ahero-text">
            <Link className="aback" href="/blog">← Wisdom</Link>
            <div className="alabel">✦ Wisdom · Article{courseTitle ? ` · ${courseTitle}` : ""}</div>
            <h1><Emph text={post.title} /></h1>
            {post.excerpt && <p className="aexcerpt">{post.excerpt}</p>}
            <div className="achips">
              {author && <span><Illus name="hand" />{author}</span>}
              {date && <span><Illus name="s-cal" />{date}</span>}
              <span><Illus name="s-book" />{minutes} min read</span>
            </div>
          </div>
          {img && <div className="aarch"><img src={img} alt="" /></div>}
        </div>
      </header>

      <section className="abody-sec"><div className="wrap">
        <div className="atools" role="group" aria-label="Reading settings">
          <span className="aseg" role="group" aria-label="Text size">
            <button type="button" onClick={() => changeSize(-1)} disabled={size === 0} aria-label="Smaller text">A<sup>−</sup></button>
            <button type="button" onClick={() => changeSize(1)} disabled={size === 2} aria-label="Larger text">A<sup>+</sup></button>
          </span>
          <button type="button" className="atool" onClick={togglePaper} aria-pressed={paper}>
            {paper ? <Icon d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /> : <Icon d="M4 5h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v13h-6a2 2 0 0 0-2 1 2 2 0 0 0-2-1H4z M12 6v13" />}
            {paper ? "Night mode" : "Reading mode"}
          </button>
          <span className="agap" />
          <ShareButtons title={plainTitle} url={url} />
        </div>
        <article className="prosa aprosa" ref={bodyRef} dangerouslySetInnerHTML={{ __html: html }} />
        <div className="ashare-end">
          <span>Share this teaching</span>
          <ShareButtons title={plainTitle} url={url} />
        </div>
      </div></section>
      </div>

      {course ? (
        <section className="acourse"><div className="wrap">
          <div className="center">
            <div className="eyebrow" data-rv>Learn this live</div>
            <h2 className="h" data-rv>Go deeper with <em>{courseTitle}</em></h2>
            <p className="lead narrow" data-rv>Mantras are learned by listening, repeating and being corrected — join a live batch with our āchāryas.</p>
          </div>
          <div className="acourse-card"><CourseCard c={course} onPay={setPayFor} onWait={setWaitFor} /></div>
        </div></section>
      ) : (
        <section style={{ paddingTop: 10 }}><div className="wrap">
          <div className="final updates" data-rv>
            <Illus name="ear" />
            <h2 className="h">Learn it <em>properly, live</em></h2>
            <p className="lead">Mantras are learned by listening, repeating and being corrected — join a live batch with our āchāryas.</p>
            <div className="ctas">
              <Link className="btn" href="/courses">Explore courses →</Link>
              <Link className="btn ghost" href="/blog">More teachings</Link>
            </div>
          </div>
        </div></section>
      )}

      {related.length > 0 && (
        <section className="alt arelated"><div className="wrap">
          <div className="lhead"><div className="eyebrow" data-rv>Continue reading</div><h2 className="h" data-rv>More from the <em>scribe’s desk</em></h2></div>
          <div className="agrid">
            {related.map((p) => {
              const im = imageUrl(p.image);
              return (
                <Link className="acard" href={`/blog/${p.slug}`} key={p.slug} data-rv>
                  {im && <div className="aimg"><img src={im} alt="" loading="lazy" /></div>}
                  <div className="abody">
                    <div className="vmeta">{niceDate(p.date || p.createdAt)}</div>
                    <h3>{p.title.replace(/\*/g, "")}</h3>
                    {p.excerpt && <p>{p.excerpt}</p>}
                    <span className="amore">Read article →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div></section>
      )}

      {showTop && (
        <button type="button" className="atop" onClick={() => window.scrollTo({ top: 0 })} aria-label="Back to top">
          <Icon d="M12 19V5 M5 12l7-7 7 7" />
        </button>
      )}
    </div>
  );
}
