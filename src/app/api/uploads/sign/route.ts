import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";

export async function GET(req: Request) {
  // Only signed-in Admin may upload pictures.
  if (!isAdminRequest(req)) return NextResponse.json({ error: "Please sign in to Admin again." }, { status: 401 });
  try {
    const cloudinary = (await import("cloudinary")).v2;
    // ensure cloudinary is configured via CLOUDINARY_URL env
    const config = (cloudinary as any).config?.() || {};
    const apiKey = config.api_key || process.env.CLOUDINARY_API_KEY;
    const apiSecret = config.api_secret || process.env.CLOUDINARY_API_SECRET;
    const cloudName = config.cloud_name || process.env.CLOUDINARY_CLOUD_NAME;

    if (!apiKey || !apiSecret) return NextResponse.json({ error: 'Cloudinary not configured' }, { status: 500 });

    const timestamp = Math.floor(Date.now() / 1000);
    // Use Cloudinary utils to create a signature
    // Every extra field sent to Cloudinary (here: folder) must be part of the signature.
    const asked = new URL(req.url).searchParams.get("folder") || "";
    const folder = /^[a-z0-9_\-/]{1,60}$/i.test(asked) ? asked : "mantra_images";
    const signature = (cloudinary as any).utils.api_sign_request({ folder, timestamp }, apiSecret);

    return NextResponse.json({ signature, timestamp, apiKey, cloudName, folder });
  } catch (err) {
    console.error('Sign error', err);
    return NextResponse.json({ error: 'Could not create signature' }, { status: 500 });
  }
}
