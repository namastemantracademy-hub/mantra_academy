"use client";
// PREVIEW ONLY: checkout with "Pay via UPI (no fee)" beside card payment. Nothing is saved, sent or charged.

import React, { useState } from "react";
import Link from "next/link";
import { Illus, IllustrationSprite } from "@/components/course/illustrations";
import { formatRupees } from "@/lib/fees";
import "@/components/course/sacred-course.css";
import "./upi-checkout.css";

const COUNTRIES = ["India", "United States", "United Kingdom", "Canada", "Australia", "Singapore", "United Arab Emirates", "Germany", "New Zealand", "Other"];

type Props = { upiLink: string; qr: string; vpa: string; amount: number; code: string; startDone?: boolean };

export function UpiCheckoutPreview({ upiLink, qr, vpa, amount, code, startDone }: Props) {
  const [name, setName] = useState(startDone ? "Ananya Sharma" : "");
  const [email, setEmail] = useState(startDone ? "ananya@example.com" : "");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("India");
  const [method, setMethod] = useState<"upi" | "card">("upi");
  const [chosen, setChosen] = useState(false); // once the student picks, the country no longer changes it
  const [utr, setUtr] = useState(startDone ? "412345678901" : "");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(Boolean(startDone));
  const [copied, setCopied] = useState(false);

  const fee = formatRupees(amount);

  const changeCountry = (c: string) => {
    setCountry(c);
    if (!chosen) setMethod(c === "India" ? "upi" : "card");
  };
  const pick = (m: "upi" | "card") => { setMethod(m); setChosen(true); setError(""); };

  const copyId = async () => {
    try { await navigator.clipboard.writeText(vpa); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {}
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Please enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Please enter a valid email address.");
    if (phone.replace(/\D/g, "").length < 8) return setError("Please enter your WhatsApp number.");
    if (method === "upi" && !/^\d{12}$/.test(utr)) return setError("The UPI reference number has exactly 12 digits. Please check it in your UPI app.");
    if (!agree) return setError("Please tick the box to agree to the terms.");
    setError("");
    if (method === "card") return setError("Preview: here the secure Razorpay payment window opens, exactly as it does today.");
    setDone(true);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="sacred uco">
      <IllustrationSprite />
      <div className="uco-preview" role="note">Preview · sample UPI ID · no payment can be made on this page</div>

      <div className="wrap uco-wrap">
        {done ? (
          <section className="uco-done" aria-live="polite">
            <div className="uco-done-icon"><Illus name="diya" /></div>
            <div className="eyebrow">Enrolment received</div>
            <h1 className="uco-h1">Thank you — we’re <em>verifying your payment</em></h1>
            <p className="uco-lead">We’ll confirm your seat by email within 24 hours, once we see your payment. The WhatsApp group link and class details come with that email.</p>
            <dl className="uco-receipt">
              <div><dt>Course</dt><dd>Lalitā Sahasranāma Sādhanā</dd></div>
              <div><dt>Amount</dt><dd>{fee} via UPI</dd></div>
              <div><dt>UPI reference</dt><dd>{utr || "—"}</dd></div>
              <div><dt>Enrolment code</dt><dd>{code}</dd></div>
              <div><dt>Email</dt><dd>{email || "—"}</dd></div>
            </dl>
            <p className="uco-small">Questions? Message us on WhatsApp and mention your enrolment code <b>{code}</b>.</p>
            <Link className="btn ghost" href="/courses/lalita-sahasranama">← Back to the course</Link>
          </section>
        ) : (
          <>
            <Link className="uco-back" href="/courses/lalita-sahasranama">← Lalitā Sahasranāma</Link>
            <div className="eyebrow">Enrolment</div>
            <h1 className="uco-h1">Join <em>Lalitā Sahasranāma Sādhanā</em></h1>

            <div className="batch uco-sum">
              <div className="uco-sum-row"><Illus name="s-cal" /><span><b>Starts January 2027</b>Sat &amp; Sun · 5:30–6:30 PM IST · live on Google Meet</span></div>
              <div className="uco-fee"><span>Course fee<small>Registration + first month</small></span><b>{fee}</b></div>
            </div>

            <form onSubmit={submit} noValidate className="uco-form">
              <fieldset className="uco-step">
                <legend><span className="uco-n">1</span>Your details</legend>
                <label className="uco-field"><span>Full name</span>
                  <input autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} placeholder="Ananya Sharma" />
                </label>
                <label className="uco-field"><span>Email</span>
                  <input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} placeholder="ananya@example.com" />
                </label>
                <div className="uco-two">
                  <label className="uco-field"><span>WhatsApp number</span>
                    <input type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setError(""); }} placeholder="+91 98765 43210" />
                  </label>
                  <label className="uco-field"><span>Country</span>
                    <select value={country} onChange={(e) => changeCountry(e.target.value)}>
                      {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                </div>
              </fieldset>

              <fieldset className="uco-step">
                <legend><span className="uco-n">2</span>Choose how to pay</legend>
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

                {method === "upi" ? (
                  <div className="uco-upi">
                    <a className="btn ghost wide uco-app" href={upiLink}>Pay {fee} with UPI app</a>
                    <p className="uco-or">or scan this code from another phone</p>
                    <div className="uco-qr-box">
                      <div className="uco-qr" dangerouslySetInnerHTML={{ __html: qr }} />
                      <div className="uco-qr-info">
                        <b className="uco-amt">{fee}</b>
                        <p>Scan with any UPI app: GPay, PhonePe, Paytm, BHIM</p>
                        <p className="uco-id">UPI ID <code>{vpa}</code> <button type="button" onClick={copyId}>{copied ? "Copied" : "Copy"}</button></p>
                        <p className="uco-id">Note <code>{code}</code></p>
                      </div>
                    </div>
                    <label className="uco-field uco-utr"><span>After paying: UPI reference number (12 digits)</span>
                      <input inputMode="numeric" autoComplete="off" maxLength={12} value={utr}
                        onChange={(e) => { setUtr(e.target.value.replace(/\D/g, "").slice(0, 12)); setError(""); }} placeholder="e.g. 412345678901" aria-describedby="utr-help" />
                      <small id="utr-help">Find it in your UPI app under payment details (also called UTR or UPI Ref No.).</small>
                    </label>
                  </div>
                ) : (
                  <p className="uco-cardnote">You’ll pay {fee} securely on Razorpay’s payment page in the next step.</p>
                )}
              </fieldset>

              <label className="uco-agree">
                <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setError(""); }} />
                <span>I agree to the <a href="/terms" target="_blank" rel="noopener">Terms</a>, <a href="/refund-policy" target="_blank" rel="noopener">Refund Policy</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span>
              </label>

              {error && <p className="uco-error" role="alert">{error}</p>}
              <button type="submit" className="btn wide uco-submit">{method === "upi" ? "Confirm enrolment" : `Continue to pay ${fee}`}</button>
              <p className="uco-small center">{method === "upi" ? "You’ll get a confirmation email once your payment is verified." : "You’ll get a confirmation email as soon as the payment goes through."}</p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
