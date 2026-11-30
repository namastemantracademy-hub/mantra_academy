"use client";

// Course editor — one page per course, laid out in the same order as the course page.
// Every box starts with what visitors see now. Saving stores only what you changed;
// anything left as it was keeps following the built-in text.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, ImageUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Course } from "@/lib/initial-data";
import { getCourseExperience } from "@/lib/course-experience";
import { builtInContent, resolveContent, type CoursePageText, type Faq, type ResolvedContent } from "@/lib/course-content";
import { feeLabel, feeNote, formatRupees, normalizeFeeType, type FeeType } from "@/lib/fees";
import { refreshAdminSummary } from "@/lib/admin-summary";

type Settings = {
  registrationsOpen: boolean;
  startDate: string;
  batchInfo: string;
  price: string;
  feeType: FeeType;
  priceUSD: string;
  personalClasses: boolean;
  studentsCompleted: string;
  studentRating: string;
  image: any;
};
type Text = {
  title: string;
  subtitle: string;
  lead: string;
  cardLine: string;
  facts: [string, string][];
  forYou: string[];
  includes: string[];
  includesOn: boolean;
  faqs: Faq[];
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const imgUrl = (img: any) => (!img ? "" : typeof img === "string" ? img : img.secure_url || img.url || "");

function toText(r: ResolvedContent): Text {
  return {
    title: r.title, subtitle: r.subtitle, lead: r.lead, cardLine: r.cardLine,
    facts: r.facts.map(([a, b]) => [a, b] as [string, string]),
    forYou: [...r.forYou], includes: [...r.includes], includesOn: r.showIncludes,
    faqs: r.faqs.map((f) => ({ question: f.question, answer: f.answer })),
  };
}

const SECTIONS = [
  ["batch", "Batch & fees"],
  ["top", "Top of page"],
  ["facts", "Quick facts"],
  ["foryou", "Is this for you?"],
  ["includes", "What's included"],
  ["faq", "FAQs"],
  ["numbers", "Student numbers"],
] as const;

export default function CourseEditorPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const x = getCourseExperience(slug);

  const [course, setCourse] = useState<(Course & { page?: CoursePageText | null }) | null>(null);
  const [missing, setMissing] = useState(false);
  const [s, setS] = useState<Settings | null>(null);
  const [t, setT] = useState<Text | null>(null);
  const [saved, setSaved] = useState<{ s: Settings; t: Text } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);

  const load = async () => {
    const r = await fetch(`/api/courses/${encodeURIComponent(slug)}`, { cache: "no-store" });
    if (!r.ok) { setMissing(true); return; }
    const c = await r.json();
    const settings: Settings = {
      registrationsOpen: c.registrationsOpen !== false,
      startDate: c.startDate ? String(c.startDate).slice(0, 10) : "",
      batchInfo: c.batchInfo || "",
      price: typeof c.price === "number" ? String(c.price) : "",
      feeType: normalizeFeeType(c.feeType),
      priceUSD: c.priceUSD > 0 ? String(c.priceUSD) : "",
      personalClasses: c.personalClasses !== false,
      studentsCompleted: c.studentsCompleted || "",
      studentRating: c.studentRating || "",
      image: c.image,
    };
    const text = toText(resolveContent(c, x));
    setCourse(c); setS(settings); setT(text); setSaved({ s: settings, t: text });
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [slug]);

  // The built-in text, worked out with the fee type and price in the form (so "Reset" matches).
  const base = useMemo(() => (course && s ? builtInContent({ ...course, price: Number(s.price) || 0, feeType: s.feeType }, x) : null), [course, s, x]);
  const dirty = Boolean(saved && s && t && (!same(saved.s, s) || !same(saved.t, t)));

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (missing) return <div className="adm-page"><p>Course not found. <Link href="/admin/courses">Back to courses</Link></p></div>;
  if (!course || !s || !t || !base) return <div className="adm-page"><p className="adm-muted">Loading course…</p></div>;

  const setText = (patch: Partial<Text>) => setT({ ...t, ...patch });
  const baseText = toText(base);
  const setSet = (patch: Partial<Settings>) => {
    const next = { ...s, ...patch };
    setS(next);
    // Built-in facts mention the fee ("₹4,000 · complete fee"); keep them in step unless you wrote your own.
    if (("price" in patch || "feeType" in patch) && same(t.facts, baseText.facts)) {
      setT({ ...t, facts: builtInContent({ ...course, price: Number(next.price) || 0, feeType: next.feeType }, x).facts });
    }
  };
  const usaNote = Boolean(x.usaBatch);
  const personal = Boolean(x.personal);

  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(1);
    try {
      const m = await import("@/lib/uploadClient");
      const j: any = await m.uploadFileToCloudinary(file, { onProgress: (p) => setUploading(Math.max(1, p)) });
      setSet({ image: { url: j.secure_url || j.url, publicId: j.public_id, format: j.format, width: j.width, height: j.height, bytes: j.bytes } });
    } catch {
      toast({ variant: "destructive", title: "Photo not uploaded", description: "Please try again with a smaller JPG or PNG." });
    } finally { setUploading(0); }
  };

  const save = async () => {
    const price = Number(s.price);
    if (s.price.trim() === "" || !Number.isFinite(price) || price < 0) { toast({ variant: "destructive", title: "Check the price", description: "Enter the fee in rupees, e.g. 4000." }); return; }
    if (!t.title.trim()) { toast({ variant: "destructive", title: "Course name is empty" }); return; }
    const usd = s.priceUSD.trim() === "" ? null : Number(s.priceUSD);
    if (usd !== null && (!Number.isFinite(usd) || usd < 0)) { toast({ variant: "destructive", title: "Check the US$ price" }); return; }

    const clean = {
      facts: t.facts.filter(([b]) => b.trim()).map(([b, sm]) => [b.trim(), sm.trim()] as [string, string]),
      forYou: t.forYou.map((v) => v.trim()).filter(Boolean),
      includes: t.includes.map((v) => v.trim()).filter(Boolean),
      faqs: t.faqs.filter((f) => f.question.trim()).map((f) => ({ question: f.question.trim(), answer: f.answer.trim() })),
    };
    // Keep only what differs from the built-in text; the rest keeps following it.
    const page: CoursePageText = {
      title: t.title.trim() === baseText.title ? null : t.title.trim(),
      subtitle: t.subtitle.trim() === baseText.subtitle ? null : t.subtitle.trim(),
      lead: t.lead.trim() === baseText.lead.trim() ? null : t.lead.trim(),
      cardLine: t.cardLine.trim() === baseText.cardLine.trim() ? null : t.cardLine.trim(),
      facts: same(clean.facts, baseText.facts) ? null : clean.facts,
      forYou: same(clean.forYou, baseText.forYou) ? null : clean.forYou,
      includes: t.includesOn === baseText.includesOn && same(clean.includes, baseText.includes) ? null : t.includesOn ? clean.includes : [],
      faqs: same(clean.faqs, baseText.faqs) ? null : clean.faqs,
    };
    const body: Record<string, any> = {
      registrationsOpen: s.registrationsOpen,
      batchInfo: s.batchInfo.trim(),
      price,
      feeType: s.feeType,
      priceUSD: usd,
      studentsCompleted: s.studentsCompleted.trim(),
      studentRating: s.studentRating.trim(),
      image: s.image,
      page,
    };
    if (s.startDate && s.startDate !== saved?.s.startDate) body.startDate = s.startDate;
    if (personal) body.personalClasses = s.personalClasses;

    setSaving(true);
    try {
      const r = await fetch(`/api/courses/${encodeURIComponent(slug)}`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 401) throw new Error("signin");
      if (!r.ok) throw new Error("fail");
      refreshAdminSummary();
      await load();
      toast({ title: "Saved", description: "The course page shows your changes within a minute." });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Not saved", description: e?.message === "signin" ? "Your Admin sign-in has expired. Sign in again, then save." : "Please check your connection and try again." });
    } finally { setSaving(false); }
  };

  const Reset = ({ keys }: { keys: (keyof Text)[] }) => {
    const changed = keys.some((k) => !same(t[k], baseText[k]));
    if (!changed) return <span className="ced-orig">Original text</span>;
    return (
      <button type="button" className="ced-reset" onClick={() => setText(Object.fromEntries(keys.map((k) => [k, baseText[k]])) as Partial<Text>)}>
        <RotateCcw className="h-3.5 w-3.5" />Reset to original
      </button>
    );
  };

  const amount = s.price && Number(s.price) >= 0 ? formatRupees(Number(s.price)) : "₹—";

  return (
    <div className="adm-page ced">
      <div className="ced-head">
        <div>
          <Link href="/admin/courses" className="ced-back">← All courses</Link>
          <h1 className="adm-h1">{t.title || "Course"}</h1>
          <p className="adm-sub">Each box shows what the course page shows now. Change it, then press <b>Save changes</b>.</p>
        </div>
        <a className="adm-btn sec" href={`/courses/${slug}`} target="_blank" rel="noopener noreferrer">View page <ExternalLink className="h-4 w-4" /></a>
      </div>

      <nav className="ced-jump" aria-label="Sections">
        {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>

      {/* ---------------- BATCH & FEES ---------------- */}
      <section className="adm-card ced-sec" id="batch">
        <div className="ced-h"><h2 className="adm-h2">Batch &amp; fees</h2></div>

        <div className="ced-field">
          <span className="ced-l">Registrations</span>
          <div className="adm-seg" role="group" aria-label="Registrations">
            <button type="button" className={s.registrationsOpen ? "on o" : ""} onClick={() => setSet({ registrationsOpen: true })}>Open · Pay &amp; Enroll</button>
            <button type="button" className={!s.registrationsOpen ? "on w" : ""} onClick={() => setSet({ registrationsOpen: false })}>Closed · Waitlist</button>
          </div>
        </div>

        <div className="ced-row2">
          <label className="ced-field"><span className="ced-l">Next batch starts</span>
            <input className="ced-in" type="date" value={s.startDate} onChange={(e) => setSet({ startDate: e.target.value })} />
          </label>
          <label className="ced-field"><span className="ced-l">Class days &amp; time</span>
            <input className="ced-in" placeholder="e.g. Sat & Sun · 7:00–8:00 PM IST" value={s.batchInfo} onChange={(e) => setSet({ batchInfo: e.target.value })} />
          </label>
        </div>

        <div className="ced-field">
          <span className="ced-l">What does the fee cover?</span>
          <div className="ced-choice">
            <button type="button" className={s.feeType === "full" ? "on" : ""} onClick={() => setSet({ feeType: "full" })}>
              <b>Complete fee, paid once</b><small>Workshops and short courses — nothing more to pay</small>
            </button>
            <button type="button" className={s.feeType === "registration" ? "on" : ""} onClick={() => setSet({ feeType: "registration" })}>
              <b>Monthly course</b><small>This amount is registration + 1st month; later months are collected separately</small>
            </button>
          </div>
        </div>

        <div className="ced-row2">
          <label className="ced-field"><span className="ced-l">Fee in ₹</span>
            <input className="ced-in" inputMode="numeric" value={s.price} onChange={(e) => setSet({ price: e.target.value.replace(/[^\d]/g, "") })} />
          </label>
          <label className="ced-field"><span className="ced-l">Fee in US$ <i>(optional, for visitors abroad)</i></span>
            <input className="ced-in" inputMode="numeric" placeholder={x.usd ? `${x.usd} (suggested)` : "e.g. 45"} value={s.priceUSD} onChange={(e) => setSet({ priceUSD: e.target.value.replace(/[^\d]/g, "") })} />
          </label>
        </div>

        <div className="ced-preview" aria-live="polite">
          <small>Visitors will see</small>
          <div className="pv-amt">{amount}{s.priceUSD ? <span> ≈ US${s.priceUSD}</span> : null}</div>
          <div className="pv-lab">{feeLabel(s.feeType)}</div>
          <p>{feeNote(s.feeType)}</p>
        </div>

        {personal && (
          <div className="ced-field">
            <span className="ced-l">Personal 1:1 classes</span>
            <div className="adm-seg" role="group" aria-label="Personal classes">
              <button type="button" className={s.personalClasses ? "on o" : ""} onClick={() => setSet({ personalClasses: true })}>Offered</button>
              <button type="button" className={!s.personalClasses ? "on w" : ""} onClick={() => setSet({ personalClasses: false })}>Not offered</button>
            </div>
            <small className="ced-hint">The 1:1 price is the same for all courses — change it under Settings if needed.</small>
          </div>
        )}
        {usaNote && <p className="ced-hint">The USA evening batch has its own page and Razorpay link; its details are not edited here.</p>}
      </section>

      {/* ---------------- TOP OF PAGE ---------------- */}
      <section className="adm-card ced-sec" id="top">
        <div className="ced-h"><h2 className="adm-h2">Top of page</h2><Reset keys={["title", "subtitle", "lead", "cardLine"]} /></div>
        <div className="ced-photo">
          <div className="ph">{imgUrl(s.image) ? <img src={imgUrl(s.image)} alt="" /> : <span>No photo</span>}</div>
          <div>
            <span className="ced-l">Cover photo</span>
            <small className="ced-hint">Shown at the top of the page and on the course card. Use a photo you own; it is made small automatically.</small>
            <label className="adm-btn sec ced-up"><ImageUp className="h-4 w-4" />{uploading ? `Uploading ${uploading}%…` : "Change photo"}
              <input type="file" accept="image/*" hidden disabled={Boolean(uploading)} onChange={(e) => upload(e.target.files?.[0])} />
            </label>
          </div>
        </div>
        <label className="ced-field"><span className="ced-l">Course name</span>
          <input className="ced-in" value={t.title} onChange={(e) => setText({ title: e.target.value })} />
        </label>
        <label className="ced-field"><span className="ced-l">Line under the name</span>
          <input className="ced-in" value={t.subtitle} onChange={(e) => setText({ subtitle: e.target.value })} />
        </label>
        <label className="ced-field"><span className="ced-l">Intro paragraph</span>
          <textarea className="ced-in" rows={3} value={t.lead} onChange={(e) => setText({ lead: e.target.value })} />
          <small className="ced-hint">Put *stars* around words to highlight them in gold.{usaNote ? " On Śrī Rudram this paragraph is replaced by the USA batch card." : ""}</small>
        </label>
        <label className="ced-field"><span className="ced-l">One line on the course card <i>(Courses list &amp; home page)</i></span>
          <input className="ced-in" value={t.cardLine} onChange={(e) => setText({ cardLine: e.target.value })} />
        </label>
      </section>

      {/* ---------------- QUICK FACTS ---------------- */}
      <section className="adm-card ced-sec" id="facts">
        <div className="ced-h"><h2 className="adm-h2">Quick facts strip</h2><Reset keys={["facts"]} /></div>
        <p className="ced-hint">The row of small facts under the top of the page — up to 5. Example: <b>20 live classes</b> · on Google Meet.</p>
        {t.facts.map(([b, sm], i) => (
          <div className="ced-item two" key={i}>
            <input className="ced-in" aria-label={`Fact ${i + 1} big text`} placeholder="Big text, e.g. 20 live classes" value={b} onChange={(e) => setText({ facts: t.facts.map((f, j) => (j === i ? [e.target.value, f[1]] : f)) })} />
            <input className="ced-in" aria-label={`Fact ${i + 1} small text`} placeholder="Small text, e.g. on Google Meet" value={sm} onChange={(e) => setText({ facts: t.facts.map((f, j) => (j === i ? [f[0], e.target.value] : f)) })} />
            <Moves list={t.facts} i={i} set={(facts) => setText({ facts })} />
          </div>
        ))}
        {t.facts.length < 5 && <button type="button" className="ced-add" onClick={() => setText({ facts: [...t.facts, ["", ""]] })}><Plus className="h-4 w-4" />Add a fact</button>}
      </section>

      {/* ---------------- FOR YOU ---------------- */}
      <section className="adm-card ced-sec" id="foryou">
        <div className="ced-h"><h2 className="adm-h2">“Is this for you?”</h2><Reset keys={["forYou"]} /></div>
        <p className="ced-hint">Short lines your students will recognise themselves in. 4–6 works best.</p>
        <StringList list={t.forYou} set={(forYou) => setText({ forYou })} placeholder="e.g. I want to read the Gītā in Sanskrit." addLabel="Add a line" />
      </section>

      {/* ---------------- INCLUDES ---------------- */}
      <section className="adm-card ced-sec" id="includes">
        <div className="ced-h"><h2 className="adm-h2">What’s included in the fee</h2><Reset keys={["includes", "includesOn"]} /></div>
        <label className="ced-check">
          <input type="checkbox" checked={t.includesOn} onChange={(e) => setText({ includesOn: e.target.checked })} />
          Show a “Fees” box with this list on the page{personal ? " (always shown when 1:1 classes are offered)" : ""}
        </label>
        {(t.includesOn || personal) && <StringList list={t.includes} set={(includes) => setText({ includes })} placeholder="e.g. Course manual (PDF)" addLabel="Add an item" />}
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section className="adm-card ced-sec" id="faq">
        <div className="ced-h"><h2 className="adm-h2">FAQs</h2><Reset keys={["faqs"]} /></div>
        <p className="ced-hint">The first question opens by itself. Links: [text](https://…). Bold: **text**.</p>
        {t.faqs.map((f, i) => (
          <div className="ced-faq" key={i}>
            <div className="ced-item">
              <input className="ced-in q" aria-label={`Question ${i + 1}`} placeholder="Question" value={f.question} onChange={(e) => setText({ faqs: t.faqs.map((g, j) => (j === i ? { ...g, question: e.target.value } : g)) })} />
              <Moves list={t.faqs} i={i} set={(faqs) => setText({ faqs })} />
            </div>
            <textarea className="ced-in" rows={2} aria-label={`Answer ${i + 1}`} placeholder="Answer" value={f.answer} onChange={(e) => setText({ faqs: t.faqs.map((g, j) => (j === i ? { ...g, answer: e.target.value } : g)) })} />
          </div>
        ))}
        <button type="button" className="ced-add" onClick={() => setText({ faqs: [...t.faqs, { question: "", answer: "" }] })}><Plus className="h-4 w-4" />Add a question</button>
      </section>

      {/* ---------------- NUMBERS ---------------- */}
      <section className="adm-card ced-sec" id="numbers">
        <div className="ced-h"><h2 className="adm-h2">Student numbers</h2></div>
        <div className="ced-row2">
          <label className="ced-field"><span className="ced-l">Students completed</span>
            <input className="ced-in" placeholder={x.stats?.completed ? `${x.stats.completed} (built-in)` : "e.g. 52+ — leave empty to hide"} value={s.studentsCompleted} onChange={(e) => setSet({ studentsCompleted: e.target.value })} />
          </label>
          <label className="ced-field"><span className="ced-l">Rating out of 5</span>
            <input className="ced-in" placeholder={x.stats?.rating ? `${x.stats.rating} (built-in)` : "Only from real student ratings"} value={s.studentRating} onChange={(e) => setSet({ studentRating: e.target.value })} />
          </label>
        </div>
      </section>

      <div className={`ced-bar${dirty ? " dirty" : ""}`}>
        <span>{dirty ? "You have unsaved changes" : "All changes saved"}</span>
        {dirty && <button type="button" className="adm-btn sec" disabled={saving} onClick={() => saved && (setS(saved.s), setT(saved.t))}>Undo</button>}
        <button type="button" className="adm-btn pri" disabled={!dirty || saving || Boolean(uploading)} onClick={save}>{saving ? "Saving…" : "Save changes"}</button>
      </div>
    </div>
  );
}

function Moves<T>({ list, i, set }: { list: T[]; i: number; set: (l: T[]) => void }) {
  const move = (d: number) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; set(l); };
  return (
    <span className="ced-moves">
      <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(-1)}><ArrowUp className="h-4 w-4" /></button>
      <button type="button" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(1)}><ArrowDown className="h-4 w-4" /></button>
      <button type="button" aria-label="Delete" className="del" onClick={() => set(list.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
    </span>
  );
}

function StringList({ list, set, placeholder, addLabel }: { list: string[]; set: (l: string[]) => void; placeholder: string; addLabel: string }) {
  return (
    <>
      {list.map((v, i) => (
        <div className="ced-item" key={i}>
          <input className="ced-in" aria-label={`Line ${i + 1}`} placeholder={placeholder} value={v} onChange={(e) => set(list.map((w, j) => (j === i ? e.target.value : w)))} />
          <Moves list={list} i={i} set={set} />
        </div>
      ))}
      <button type="button" className="ced-add" onClick={() => set([...list, ""])}><Plus className="h-4 w-4" />{addLabel}</button>
    </>
  );
}
