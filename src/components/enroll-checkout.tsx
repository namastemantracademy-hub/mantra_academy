"use client";
// Checkout page: details → choose UPI (no fee) or card (Razorpay, exactly the same flow as before) → confirm.

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Illus, IllustrationSprite } from "@/components/course/illustrations";
import { loadCheckoutScript } from "@/components/pay-enroll-dialog";
import { feeShortLabel, formatRupees, normalizeFeeType } from "@/lib/fees";
import "@/components/course/sacred-course.css";
import "./enroll-checkout.css";

const COUNTRIES = ["India", "United States", "United Kingdom", "Canada", "Australia", "Singapore", "United Arab Emirates", "Germany", "New Zealand", "Other"];
const WHATSAPP = "https://wa.me/919108787550";
// Where each app shows the UTR (the 12-digit number the bank also shows).
const UTR_HELP = [
  { app: "PhonePe", where: "Open the payment → under “Debited from”, copy the number after “UTR”." },
  { app: "GPay", where: "Open the payment → copy the “UPI transaction ID”." },
  { app: "Paytm", where: "Open the payment → copy the “UPI Ref No.”." },
  { app: "Other", where: "Open the payment details and look for “UTR”, “UPI Ref No.” or “RRN”: 12 digits." },
];

type Props = {
  slug: string;
  title: string;
  price: number;
  feeType?: string;
  payable: boolean;
  startLine: string;
  schedule: string;
  child: boolean;
  upi: { link: string; qr: string; vpa: string; code: string } | null;
};

export function EnrollCheckout({ slug, title, price, feeType, payable, startLine, schedule, child, upi }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("India");
  const [method, setMethod] = useState<"upi" | "card">(upi ? "upi" : "card");
  const [chosen, setChosen] = useState(false); // once the student picks, the country no longer changes it
  const [utr, setUtr] = useState("");
  const [utrWarn, setUtrWarn] = useState("");
  const [helpApp, setHelpApp] = useState<number | null>(null);
  const [agree, setAgree] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ code: string; utr: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const fee = formatRupees(price);
  const back = `/courses/${slug}`;
  const clear = () => setError("");

  const changeCountry = (c: string) => {
    setCountry(c);
    if (!chosen && upi) setMethod(c === "India" ? "upi" : "card");
  };
  // The UTR is the 12-digit number your bank shows. Apps give it different names, and also show their own IDs
  // (PhonePe "T2612…", which has letters and more digits). Never cut a wrong number down to 12 digits: ask again.
  const onUtr = (raw: string) => {
    clear();
    const v = raw.replace(/[\s-]/g, "");
    if (/[a-z]/i.test(v)) {
      setUtr("");
      return setUtrWarn("That looks like the app’s own transaction ID (it has letters). Please copy the 12-digit UTR instead. In PhonePe it’s under “Debited from”.");
    }
    const d = v.replace(/\D/g, "");
    if (d.length > 12) {
      setUtr("");
      return setUtrWarn(`That number has ${d.length} digits, but the UTR has exactly 12. Please copy the UTR again.`);
    }
    setUtrWarn("");
    setUtr(d);
  };

  const pick = (m: "upi" | "card") => { setMethod(m); setChosen(true); clear(); };

  const copyId = async () => {
    if (!upi) return;
    try { await navigator.clipboard.writeText(upi.vpa); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {}
  };

  const problem = () => {
    if (name.trim().length < 2) return "Please enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Please enter a valid email address.";
    if (!/^\+?[0-9 ()-]{7,20}$/.test(phone.trim())) return "Please enter your WhatsApp number, with country code if outside India.";
    if (method === "upi" && !/^\d{12}$/.test(utr)) return "Please enter the 12-digit UTR from your UPI app (see the help under the box).";
    if (!agree) return "Please tick the box to agree to the terms.";
    if (child && !guardian) return "Please confirm you are the child's parent or guardian.";
    return "";
  };

  // Card: the same Razorpay checkout as the old pop-up (same order, verify and thank-you steps).
  const payByCard = async () => {
    const loaded = await loadCheckoutScript();
    if (!loaded || !window.Razorpay) throw new Error("Could not load the payment window. Check your connection and try again.");
    const res = await fetch("/api/payments/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, name: name.trim(), email: email.trim(), phone: phone.trim(), consent: agree, guardian }),
    });
    const order = await res.json();
    if (!res.ok) throw new Error(order?.error || "Could not start the payment");
    const rzp = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "Mantra Academy",
      description: `${order.courseTitle} (${normalizeFeeType(order.feeType) === "full" ? "workshop fee" : "registration + 1st month"})`.slice(0, 255),
      prefill: { name: name.trim(), email: email.trim(), contact: phone.trim() },
      notes: { course_slug: slug },
      theme: { color: "#8A3B0F" },
      handler: async (response: any) => {
        try {
          const v = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(response) });
          const data = await v.json().catch(() => ({}));
          if (!v.ok) throw new Error(data?.error || "Payment verification failed");
        } catch (err) {
          // The webhook will still record a genuine payment; the thank-you page shows the latest status either way.
          console.error(err);
        }
        router.push(`/enroll/thank-you?order=${encodeURIComponent(response.razorpay_order_id)}`);
      },
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on("payment.failed", (resp: any) => {
      setError(resp?.error?.description || "Payment failed. You can try again.");
      setBusy(false);
    });
    rzp.open();
  };

  const payByUpi = async () => {
    const res = await fetch("/api/payments/upi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, name: name.trim(), email: email.trim(), phone: phone.trim(), country, utr, code: upi?.code, consent: agree, guardian }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d?.error || "Could not save your enrolment. Please try again.");
    setDone({ code: d.code, utr: d.utr, email: d.email });
    setBusy(false);
    window.scrollTo({ top: 0 });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = problem();
    if (p) return setError(p);
    clear();
    setBusy(true);
    try {
      if (method === "upi") await payByUpi(); else await payByCard();
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  if (!payable) {
    return (
      <div className="sacred uco">
        <div className="wrap uco-wrap uco-done">
          <div className="eyebrow">Enrolment</div>
          <h1 className="uco-h1">Registrations for <em>{title}</em> are not open right now</h1>
          <p className="uco-lead">Join the waitlist on the course page and we’ll tell you first when the next batch opens.</p>
          <Link className="btn" href={back}>Go to the course page</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sacred uco">
      <IllustrationSprite />
      <div className="wrap uco-wrap">
        {done ? (
          <section className="uco-done" aria-live="polite">
            <div className="uco-done-icon"><Illus name="diya" /></div>
            <div className="eyebrow">Enrolment received</div>
            <h1 className="uco-h1">Thank you — we’re <em>verifying your payment</em></h1>
            <p className="uco-lead">We’ll confirm your seat by email within 24 hours, once we see your payment. The WhatsApp group link and class details come with that email.</p>
            <dl className="uco-receipt">
              <div><dt>Course</dt><dd>{title}</dd></div>
              <div><dt>Amount</dt><dd>{fee} via UPI</dd></div>
              <div><dt>UTR</dt><dd>{done.utr}</dd></div>
              <div><dt>Enrolment code</dt><dd>{done.code}</dd></div>
              <div><dt>Email</dt><dd>{done.email}</dd></div>
            </dl>
            <p className="uco-small">Questions? <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a> and mention your enrolment code <b>{done.code}</b>.</p>
            <Link className="btn ghost" href={back}>← Back to the course</Link>
          </section>
        ) : (
          <>
            <Link className="uco-back" href={back}>← {title}</Link>
            <div className="eyebrow">Enrolment</div>
            <h1 className="uco-h1">Join <em>{title}</em></h1>

            <div className="batch uco-sum">
              <div className="uco-sum-row"><Illus name="s-cal" /><span><b>{startLine}</b>{schedule ? `${schedule} · ` : ""}live on Google Meet</span></div>
              <div className="uco-fee"><span>Course fee<small>{feeShortLabel(feeType)}</small></span><b>{fee}</b></div>
            </div>

            <form onSubmit={submit} noValidate className="uco-form">
              <fieldset className="uco-step" disabled={busy}>
                <legend><span className="uco-n">1</span>Your details</legend>
                <label className="uco-field"><span>Full name</span>
                  <input autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); clear(); }} placeholder="Ananya Sharma" />
                </label>
                <label className="uco-field"><span>Email</span>
                  <input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); clear(); }} placeholder="ananya@example.com" />
                </label>
                <div className="uco-two">
                  <label className="uco-field"><span>WhatsApp number</span>
                    <input type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); clear(); }} placeholder="+91 98765 43210" />
                  </label>
                  <label className="uco-field"><span>Country</span>
                    <select value={country} onChange={(e) => changeCountry(e.target.value)} autoComplete="country-name">
                      {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                </div>
              </fieldset>

              <fieldset className="uco-step" disabled={busy}>
                <legend><span className="uco-n">2</span>{upi ? "Choose how to pay" : "Payment"}</legend>
                {upi && (
                  <div className="uco-opts" role="radiogroup" aria-label="Payment method">
                    <label className={`uco-opt${method === "upi" ? " on" : ""}`}>
                      <input type="radio" name="method" checked={method === "upi"} onChange={() => pick("upi")} />
                      <span className="uco-dot" aria-hidden />
                      <span className="uco-opt-t"><b>Pay via UPI <em className="uco-badge">No fee</em></b>
                        <small>For any Indian bank account, including NRE/NRO accounts of NRIs.</small></span>
                    </label>
                    <label className={`uco-opt${method === "card" ? " on" : ""}`}>
                      <input type="radio" name="method" checked={method === "card"} onChange={() => pick("card")} />
                      <span className="uco-dot" aria-hidden />
                      <span className="uco-opt-t"><b>Card or international payment</b>
                        <small>Visa, Mastercard, Amex and more · secure payment by Razorpay</small></span>
                    </label>
                  </div>
                )}

                {upi && method === "upi" ? (
                  <div className="uco-upi">
                    <a className="btn ghost wide uco-app" href={upi.link}>Pay {fee} with UPI app</a>
                    <p className="uco-or">or scan this code from another phone</p>
                    <div className="uco-qr-box">
                      <div className="uco-qr" dangerouslySetInnerHTML={{ __html: upi.qr }} />
                      <div className="uco-qr-info">
                        <b className="uco-amt">{fee}</b>
                        <p>Scan with any UPI app: GPay, PhonePe, Paytm, BHIM</p>
                        <p className="uco-id">UPI ID <code>{upi.vpa}</code> <button type="button" onClick={copyId}>{copied ? "Copied" : "Copy"}</button></p>
                        <p className="uco-id">Note <code>{upi.code}</code></p>
                      </div>
                    </div>
                    <label className="uco-field uco-utr"><span>After paying, enter the 12-digit UTR</span>
                      <input inputMode="numeric" autoComplete="off" value={utr}
                        onChange={(e) => onUtr(e.target.value)} placeholder="UTR number" aria-describedby="utr-warn" aria-invalid={Boolean(utrWarn)} />
                      {utrWarn ? <small id="utr-warn" className="uco-warn" role="alert">{utrWarn}</small>
                        : utr.length > 0 && utr.length < 12 ? <small id="utr-warn" className="uco-count">{utr.length} of 12 digits</small> : null}
                    </label>
                    <div className="uco-where" id="utr-help">
                      {helpApp === null ? (
                        <button type="button" className="uco-where-link" onClick={() => setHelpApp(0)}>Where do I find the UTR?</button>
                      ) : (
                        <>
                          <div className="uco-apps" role="tablist" aria-label="Your UPI app">
                            {UTR_HELP.map((h, i) => (
                              <button key={h.app} type="button" role="tab" aria-selected={helpApp === i} className={helpApp === i ? "on" : ""} onClick={() => setHelpApp(i)}>{h.app}</button>
                            ))}
                          </div>
                          <p role="tabpanel">{UTR_HELP[helpApp].where}</p>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="uco-cardnote">You’ll pay {fee} securely on Razorpay’s payment window in the next step{upi ? "" : " · UPI, cards and net banking"}.</p>
                )}
              </fieldset>

              <div className="uco-consent">
                <p className="uco-small">We use your details only to confirm your seat, send your receipt and share class links on email and WhatsApp. We never sell your details. <a href="/privacy" target="_blank" rel="noopener">How we use your data</a></p>
                <label className="uco-agree">
                  <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); clear(); }} />
                  <span>I agree to the <a href="/terms" target="_blank" rel="noopener">Terms</a>, <a href="/refund-policy" target="_blank" rel="noopener">Refund Policy</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span>
                </label>
                {child && (
                  <label className="uco-agree">
                    <input type="checkbox" checked={guardian} onChange={(e) => { setGuardian(e.target.checked); clear(); }} />
                    <span>I am the child’s parent or guardian, and I give consent for my child to join and for their details to be used for these classes.</span>
                  </label>
                )}
              </div>

              {error && <p className="uco-error" role="alert">{error}</p>}
              <button type="submit" className="btn wide uco-submit" disabled={busy}>
                {busy ? (method === "upi" ? "Saving…" : "Opening secure payment…") : method === "upi" ? "Confirm enrolment" : `Continue to pay ${fee}`}
              </button>
              <p className="uco-small center">{method === "upi" ? "You’ll get a confirmation email once your payment is verified." : "You’ll get a confirmation email as soon as the payment goes through."}</p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
