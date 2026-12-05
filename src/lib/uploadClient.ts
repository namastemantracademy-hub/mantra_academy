// Upload a picture from Admin to Cloudinary.
// 1. Big photos are shrunk in the browser first (max 2000px, ~85% quality), so uploads are quick and pages stay light.
// 2. Direct upload to Cloudinary with a signature from /api/uploads/sign (folder + timestamp are both signed).
// 3. If that fails, the server uploads it instead (/api/uploads).
type UploadProgressCb = (percent: number) => void;

const MAX_SIDE = 2000;

/** Shrink a large image; small ones and GIF/SVG are left alone. */
export async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) || typeof createImageBitmap !== "function") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.2 * 1024 * 1024) { bmp.close?.(); return file; }
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.86));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export async function uploadFileToCloudinary(original: File, options?: { onProgress?: UploadProgressCb; folder?: string }) {
  const onProgress = options?.onProgress;
  const folder = options?.folder || "mantra_images";
  if (!original.type.startsWith("image/")) throw new Error("Please choose a picture (JPG, PNG or WebP).");
  const file = await shrinkImage(original);

  const serverUpload = async () => {
    const dataUrl = await readFileAsDataURL(file);
    const resp = await fetch("/api/uploads", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl }) });
    if (!resp.ok) {
      let msg = "Upload failed";
      try { msg = (await resp.json()).error || msg; } catch {}
      if (resp.status === 413) msg = "The picture is too big. Please use a smaller one.";
      throw new Error(msg);
    }
    return resp.json();
  };

  let sig: any = null;
  try {
    const r = await fetch(`/api/uploads/sign?folder=${encodeURIComponent(folder)}`, { credentials: "same-origin" });
    if (r.ok) sig = await r.json();
  } catch {}
  if (!sig?.cloudName || !sig?.signature) return serverUpload();

  return new Promise<any>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", sig.apiKey);
    form.append("timestamp", String(sig.timestamp));
    form.append("signature", sig.signature);
    if (sig.folder) form.append("folder", sig.folder);
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`);
    xhr.responseType = "json";
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) { try { onProgress(Math.round((ev.loaded / ev.total) * 100)); } catch {} }
    };
    const fallback = () => serverUpload().then(resolve).catch(reject);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve(xhr.response) : fallback());
    xhr.onerror = fallback;
    xhr.send(form);
  });
}

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
}
