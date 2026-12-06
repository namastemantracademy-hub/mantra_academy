// Share previews: the title, text and picture WhatsApp, Facebook, X and Google show when a page link is shared.
import type { Metadata } from "next";

export const SITE_URL = "https://www.mantracademy.in";
const SITE_CARD = "/images/share/site.jpg?v=1";

/** A saved photo (text or Cloudinary object) cut to the 1200 × 630 share size. Cloudinary only; other addresses are used as they are. */
export function shareImage(image: any): string | undefined {
  const url: string | undefined = typeof image === "string" ? image : image?.secure_url || image?.secureUrl || image?.url || image?.src || undefined;
  if (!url || /placehold\.co/i.test(url)) return undefined; // the Admin's grey placeholder is not a photo
  return url.replace(/\/image\/upload\/(?:[^/]*,[^/]*\/|[a-z]_[^/]*\/)*/, "/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/");
}

type ShareInput = {
  title: string;
  description?: string;
  path: string;
  image?: string;
  imageAlt?: string;
  type?: "website" | "article";
  publishedTime?: string;
  authors?: string[];
};

/** Page title + description + share preview + the page's one true address. */
export function shareMeta({ title, description, path, image, imageAlt, type = "website", publishedTime, authors }: ShareInput): Metadata {
  const shareTitle = title.replace(/\s*\|\s*Mantra Academy$/, "");
  const images = [image ? { url: image, width: 1200, height: 630, alt: imageAlt || shareTitle } : { url: SITE_CARD, width: 1200, height: 630, alt: "Mantra Academy" }];
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: shareTitle,
      description,
      url: path,
      siteName: "Mantra Academy",
      locale: "en_IN",
      type,
      images,
      ...(type === "article" ? { publishedTime, authors } : {}),
    },
    twitter: { card: "summary_large_image", title: shareTitle, description, images },
  };
}
