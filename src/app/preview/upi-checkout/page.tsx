// PREVIEW ONLY: the new checkout with a "Pay via UPI (no fee)" option. Sample data, nothing is saved or sent.
import type { Metadata } from "next";
import { UpiCheckoutPreview } from "@/components/upi-checkout-preview";
import { qrSvg, upiLink } from "@/lib/qr";
import { cormorant, inter, tiro } from "../../courses/[slug]/fonts";

export const metadata: Metadata = {
  title: "Checkout preview | Mantra Academy",
  robots: { index: false, follow: false },
};

// Sample payee: not a real UPI ID, so nothing can be paid from this preview.
const SAMPLE = { vpa: "sample-upi-id@bank", name: "Mantra Academy", amount: 2000, code: "LALITA-A7K3" };

export default async function UpiCheckoutPreviewPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const link = upiLink({ vpa: SAMPLE.vpa, name: SAMPLE.name, amount: SAMPLE.amount, note: `Lalita Sahasranama ${SAMPLE.code}` });
  return (
    <div className={`${cormorant.variable} ${inter.variable} ${tiro.variable}`}>
      <UpiCheckoutPreview upiLink={link} qr={qrSvg(link)} vpa={SAMPLE.vpa} amount={SAMPLE.amount} code={SAMPLE.code} startDone={done === "1"} />
    </div>
  );
}
