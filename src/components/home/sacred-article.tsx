"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Illus, IllustrationSprite } from "@/components/course/illustrations";
import { CourseCard } from "@/components/course/course-card";
import { PayEnrollDialog } from "@/components/pay-enroll-dialog";
import { WaitlistDialog } from "@/components/waitlist-dialog";
import { getCourseExperience } from "@/lib/course-experience";
import { resolveContent } from "@/lib/course-content";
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

export function SacredArticle({ post, html, minutes, course, related }: ArticleProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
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

  return (
    <div className="sacred home article" ref={rootRef}>
      <IllustrationSprite />
      <div className="aprogress" aria-hidden><span style={{ transform: `scaleX(${progress})` }} /></div>
      {payFor && <PayEnrollDialog open onOpenChange={(o) => !o && setPayFor(null)} slug={payFor.slug} title={courseTitle} price={payFor.price} feeType={payFor.feeType} />}
      {waitFor && <WaitlistDialog open onOpenChange={(o) => !o && setWaitFor(null)} slug={waitFor.slug} title={courseTitle} />}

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
        <article className="prosa aprosa" ref={bodyRef} dangerouslySetInnerHTML={{ __html: html }} />
      </div></section>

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
    </div>
  );
}
