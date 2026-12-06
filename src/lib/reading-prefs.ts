// Wisdom articles: the reader's choices, kept on their own device.
export const PREF_READ = "ma-read"; // "paper" | "night"
export const PREF_SIZE = "ma-afs"; // "0" small | "1" normal | "2" large

/** Runs before the page paints, so a saved reading mode / text size never flashes. */
export const READING_PREFS_SCRIPT = `try{var d=document.documentElement,r=localStorage.getItem("${PREF_READ}"),z=localStorage.getItem("${PREF_SIZE}");if(r==="paper")d.dataset.aread="paper";if(z==="0"||z==="2")d.dataset.afs=z;}catch(e){}`;
