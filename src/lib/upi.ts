// Direct UPI payments (no gateway fee). Settings come from environment variables:
//   UPI_ID          the UPI ID that receives the money, e.g. mantraacademy@ybl  (UPI is hidden on the site when empty)
//   UPI_PAYEE_NAME  the name shown in the student's UPI app (default "Mantra Academy")
//   ADMIN_NOTIFY_EMAIL  where "UPI to verify" alerts go (already used for enrolment alerts)
import { randomInt } from "node:crypto";

export function upiSettings() {
  const vpa = (process.env.UPI_ID || "").trim();
  const name = (process.env.UPI_PAYEE_NAME || "Mantra Academy").trim();
  return { enabled: /^[\w.\-]{2,256}@[a-zA-Z][\w]{1,63}$/.test(vpa), vpa, name };
}

/** Short code for the payment note, e.g. LALITA-A7K3 (no 0/O/1/I to avoid mix-ups). */
export function enrolmentCode(slug: string) {
  const prefix = (slug.split("-")[0] || "MA").replace(/[^a-z]/gi, "").slice(0, 8).toUpperCase() || "MA";
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let tail = "";
  for (let i = 0; i < 4; i++) tail += abc[randomInt(abc.length)];
  return `${prefix}-${tail}`;
}

export const CODE_RE = /^[A-Z]{1,8}-[A-HJ-NP-Z2-9]{4}$/;
export const UTR_RE = /^\d{12}$/;
