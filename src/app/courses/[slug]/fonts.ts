import { Cormorant_Garamond, Inter, Montserrat, Red_Hat_Display, Tiro_Devanagari_Sanskrit } from "next/font/google";

// Self-hosted at build time, so they always load (no external font request, CSP-safe).
// latin-ext covers IAST diacritics (ā ī ū ṛ ṣ ṇ ṃ ḥ ś).
export const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

export const tiro = Tiro_Devanagari_Sanskrit({
  subsets: ["devanagari", "latin"],
  weight: "400",
  variable: "--font-tiro",
  display: "swap",
  preload: false, // only small Devanagari details; load on demand
});

// Header, menu and plain pages (was loaded from Google Fonts on every page).
export const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-montserrat",
  display: "swap",
  preload: false,
});

// Headings on every Sacred page (Dec 2026, chosen to match the Nirvana look). Loaded once in app/layout.tsx.
export const redHat = Red_Hat_Display({
  subsets: ["latin", "latin-ext"],
  weight: ["600"],
  style: ["normal", "italic"],
  variable: "--font-redhat",
  display: "swap",
});
