import { revalidatePath } from "next/cache";

/**
 * Public pages are cached (ISR). Call this after any Admin change so the
 * website shows it straight away instead of after the cache time.
 */
export function refreshSite() {
  try {
    revalidatePath("/", "layout");
  } catch (e) {
    console.error("refreshSite failed", e);
  }
}
