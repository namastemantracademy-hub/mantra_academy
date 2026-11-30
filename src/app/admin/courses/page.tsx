"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit, ExternalLink, ImageUp, PlusCircle, Trash2 } from "lucide-react";
import type { Course } from "@/lib/initial-data";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getCourseExperience } from "@/lib/course-experience";
import { resolveContent } from "@/lib/course-content";
import { feeShortLabel } from "@/lib/fees";
import { refreshAdminSummary } from "@/lib/admin-summary";

const imgUrl = (img: any) => (!img ? "" : typeof img === "string" ? img : img.secure_url || img.url || "");
const toSlug = (title: string) =>
  title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "");

export default function AdminCoursesPage() {
  const { toast } = useToast();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);

  const load = async () => {
    try {
      const r = await fetch("/api/courses", { cache: "no-store" });
      setCourses(r.ok ? await r.json() : []);
    } catch { setCourses([]); }
  };
  useEffect(() => { load(); }, []);

  const quickUpdate = async (slug: string, patch: Record<string, any>, done: string) => {
    setBusy((b) => ({ ...b, [slug]: true }));
    try {
      const r = await fetch(`/api/courses/${encodeURIComponent(slug)}`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
      if (!r.ok) throw new Error();
      setCourses((list) => (list || []).map((c) => (c.slug === slug ? ({ ...c, ...patch } as Course) : c)));
      refreshAdminSummary();
      toast({ title: "Saved", description: done });
    } catch {
      toast({ variant: "destructive", title: "Could not save", description: "Please check your connection and try again." });
    } finally {
      setBusy((b) => ({ ...b, [slug]: false }));
    }
  };

  const remove = async (c: Course, name: string) => {
    if (!window.confirm(`Delete “${name}”? Its course page will disappear from the website. This cannot be undone.`)) return;
    setBusy((b) => ({ ...b, [c.slug]: true }));
    try {
      const r = await fetch(`/api/courses/${encodeURIComponent(c.slug)}`, { method: "DELETE", credentials: "same-origin" });
      if (!r.ok) throw new Error();
      setCourses((list) => (list || []).filter((k) => k.slug !== c.slug));
      refreshAdminSummary();
      toast({ title: "Deleted", description: `${name} was removed.` });
    } catch {
      toast({ variant: "destructive", title: "Could not delete", description: "Please try again." });
    } finally {
      setBusy((b) => ({ ...b, [c.slug]: false }));
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">Courses &amp; batches</h1>
          <p className="adm-sub">Open or close registrations and set start dates here. Press <b>Edit course</b> to change fees, text and FAQs.</p>
        </div>
        <button type="button" className="adm-btn pri" onClick={() => setAdding(true)}><PlusCircle className="h-4 w-4" />Add course</button>
      </div>

      {courses === null ? <p className="adm-muted" style={{ marginTop: 18 }}>Loading…</p> : (
        <div className="adm-ccards">
          {courses.map((c) => {
            const x = getCourseExperience(c.slug);
            const name = resolveContent(c as any, x).title;
            const open = c.registrationsOpen !== false;
            const img = imgUrl(c.image) || x.heroImage;
            const b = Boolean(busy[c.slug]);
            const usd = (c as any).priceUSD || x.usd;
            return (
              <div className="adm-ccard" key={c.slug}>
                {img ? <img src={img} alt="" /> : <div />}
                <div className="body">
                  <div>
                    <h3>{name}</h3>
                    <div className="adm-muted">
                      ₹{Number(c.price || 0).toLocaleString("en-IN")} · {feeShortLabel(c.feeType)}{usd ? ` · US$${usd}` : ""}
                    </div>
                  </div>
                  <div className="adm-ctl">
                    <div className="adm-seg" role="group" aria-label="Registrations">
                      <button type="button" disabled={b} className={open ? "on o" : ""} onClick={() => !open && quickUpdate(c.slug, { registrationsOpen: true }, "Registrations are open — visitors can pay & enroll")}>Open · Pay &amp; Enroll</button>
                      <button type="button" disabled={b} className={!open ? "on w" : ""} onClick={() => open && quickUpdate(c.slug, { registrationsOpen: false }, "Closed — visitors can join the waitlist")}>Waitlist</button>
                    </div>
                    <label>Starts
                      <input type="date" disabled={b} defaultValue={c.startDate ? String(c.startDate).slice(0, 10) : ""}
                        onChange={(e) => e.target.value && quickUpdate(c.slug, { startDate: e.target.value }, "Start date saved")} />
                    </label>
                  </div>
                  <div className="foot">
                    <Link className="adm-btn pri" href={`/admin/courses/${c.slug}`}><Edit className="h-4 w-4" />Edit course</Link>
                    <a className="adm-btn sec" href={`/courses/${c.slug}`} target="_blank" rel="noopener noreferrer">View <ExternalLink className="h-4 w-4" /></a>
                    <button type="button" className="adm-btn sec" onClick={() => remove(c, name)} disabled={b} aria-label={`Delete ${name}`}><Trash2 className="h-4 w-4" style={{ color: "#a1261a" }} /></button>
                    {b && <span className="adm-muted" style={{ alignSelf: "center" }}>Saving…</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AddCourse open={adding} onOpenChange={setAdding} taken={(courses || []).map((c) => c.slug)}
        onCreated={(slug) => { setAdding(false); router.push(`/admin/courses/${slug}`); }} />
    </div>
  );
}

/** New course: just the essentials; everything else is filled in on the course editor. */
function AddCourse({ open, onOpenChange, taken, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; taken: string[]; onCreated: (slug: string) => void }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [line, setLine] = useState("");
  const [price, setPrice] = useState("");
  const [feeType, setFeeType] = useState<"full" | "registration">("full");
  const [image, setImage] = useState<any>(null);
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const slug = toSlug(title);

  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(1);
    try {
      const m = await import("@/lib/uploadClient");
      const j: any = await m.uploadFileToCloudinary(file, { onProgress: (p) => setUploading(Math.max(1, p)) });
      setImage({ url: j.secure_url || j.url, publicId: j.public_id, format: j.format, width: j.width, height: j.height, bytes: j.bytes });
    } catch {
      toast({ variant: "destructive", title: "Photo not uploaded", description: "Please try again." });
    } finally { setUploading(0); }
  };

  const create = async () => {
    if (!title.trim() || !slug) return toast({ variant: "destructive", title: "Enter the course name" });
    if (taken.includes(slug)) return toast({ variant: "destructive", title: "A course with this name already exists" });
    if (!line.trim()) return toast({ variant: "destructive", title: "Add one line about the course" });
    if (price.trim() === "") return toast({ variant: "destructive", title: "Enter the fee in rupees" });
    if (!image) return toast({ variant: "destructive", title: "Add a cover photo" });
    setSaving(true);
    try {
      const r = await fetch("/api/courses", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, title: title.trim(), description: line.trim(), price: Number(price), feeType, image, registrationsOpen: false, faqs: [], rating: 0, reviews: 0 }),
      });
      if (!r.ok) throw new Error();
      toast({ title: "Course created", description: "It starts as Waitlist. Fill in the details, then open registrations." });
      setTitle(""); setLine(""); setPrice(""); setImage(null);
      onCreated(slug);
    } catch {
      toast({ variant: "destructive", title: "Could not create the course", description: "Please try again." });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg ced-new">
        <DialogHeader><DialogTitle>Add a course</DialogTitle></DialogHeader>
        <label className="ced-field"><span className="ced-l">Course name</span>
          <input className="ced-in" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bhagavad Gītā Chanting" />
          {slug && <small className="ced-hint">Page address: mantracademy.in/courses/{slug}</small>}
        </label>
        <label className="ced-field"><span className="ced-l">One line about it</span>
          <input className="ced-in" value={line} onChange={(e) => setLine(e.target.value)} placeholder="Shown on the course card and at the top of the page" />
        </label>
        <div className="ced-row2">
          <label className="ced-field"><span className="ced-l">Fee in ₹</span>
            <input className="ced-in" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} />
          </label>
          <label className="ced-field"><span className="ced-l">The fee is</span>
            <select className="ced-in" value={feeType} onChange={(e) => setFeeType(e.target.value as any)}>
              <option value="full">Complete fee, paid once</option>
              <option value="registration">Registration + 1st month</option>
            </select>
          </label>
        </div>
        <div className="ced-field"><span className="ced-l">Cover photo</span>
          <label className="adm-btn sec ced-up"><ImageUp className="h-4 w-4" />{uploading ? `Uploading ${uploading}%…` : image ? "Photo added ✓ — change" : "Choose photo"}
            <input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
          </label>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 6 }}>
          <button type="button" className="adm-btn sec" onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className="adm-btn pri" disabled={saving || Boolean(uploading)} onClick={create}>{saving ? "Creating…" : "Create & continue"}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
