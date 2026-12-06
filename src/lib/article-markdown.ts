// Wisdom articles: Markdown → safe HTML, with a few extras for Sanskrit teaching.
// Everything is escaped first and only our own tags are added, so it is safe on the server and in the browser.
//
//   ## Heading / ### Heading    → numbered section heading (01, 02 …)
//   ::: verse                    → verse card: Devanāgarī lines, then a transliteration line, then the meaning
//                                  (an optional line "audio: https://…mp3" adds a small player)
//   ::: quote                    → centred gold pull-quote (an optional last line "— Name" becomes the source)
//   ::: glance                   → "At a glance" card, three columns: one "Title: text" per line
//   ![caption](https://…)        → rounded picture with a caption
//   • item / - item / 1. item    → lists
//   > text                       → quote
//   ---                          → divider
// A paragraph of Devanāgarī followed by an *italic translation* line also becomes a verse card.

const DEVA = /[ऀ-ॿ꣠-ꣿ]/;

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function safeUrl(u: string) {
  const url = u.trim();
  if (/^(https?:\/\/|\/|#|mailto:)/i.test(url)) return url.replace(/"/g, "%22");
  return "#";
}

/** Bold, italic, links on one escaped line. */
function inline(text: string) {
  // Links first (kept aside), so underscores or stars in web addresses are never read as formatting.
  const links: string[] = [];
  const withTokens = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, t: string, u: string) => {
    const href = safeUrl(u);
    const ext = /^https?:/i.test(href) && !/mantracademy\.in/i.test(href);
    links.push(`<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ""}>${format(esc(t))}</a>`);
    return `\u0000${links.length - 1}\u0000`;
  });
  return format(esc(withTokens)).replace(/\u0000(\d+)\u0000/g, (_m, i) => links[Number(i)]);
}

function format(s: string) {
  return s
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/(^|[\s(])_(?!\s)([^_]+?)_(?=[\s.,;:!?)]|$)/g, "$1<em>$2</em>");
}

const stripItalic = (s: string) => s.trim().replace(/^\*(.+)\*$/, "$1").replace(/^_(.+)_$/, "$1");

function verseCard(input: string[]) {
  // "audio: https://…" → a player that loads nothing until pressed
  let audio = "";
  const lines = input.filter((l) => {
    const m = l.trim().match(/^audio:\s*(\S+)$/i);
    if (m && /^https?:\/\//i.test(m[1])) { audio = m[1]; return false; }
    return true;
  });
  const deva = lines.filter((l) => DEVA.test(l));
  const rest = lines.filter((l) => !DEVA.test(l) && l.trim());
  let source = "";
  if (rest.length && /^[—–-]{1,2}\s/.test(rest[rest.length - 1].trim())) source = rest.pop()!.trim().replace(/^[—–-]{1,2}\s*/, "");
  // Two or more other lines: the first is the transliteration. One line: it is the meaning.
  const translit = rest.length >= 2 ? rest.shift()! : "";
  const meaning = rest.join(" ");
  const copy = `<button type="button" class="av-copy" data-copy-verse aria-label="Copy this verse"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg><span>Copy</span></button>`;
  return `<figure class="averse">${copy}${deva.length ? `<div class="av-deva" lang="sa">${deva.map((l) => inline(l.trim())).join("<br/>")}</div>` : ""}`
    + `${translit ? `<div class="av-tr">${inline(stripItalic(translit))}</div>` : ""}`
    + `${meaning ? `<div class="av-mean">${inline(stripItalic(meaning))}</div>` : ""}`
    + `${source ? `<figcaption>${inline(source)}</figcaption>` : ""}`
    + `${audio ? `<audio class="av-audio" controls preload="none" src="${esc(safeUrl(audio))}">Your browser cannot play this audio.</audio>` : ""}</figure>`;
}

function quoteCard(lines: string[]) {
  const rest = lines.filter((l) => l.trim());
  let source = "";
  if (rest.length > 1 && /^[—–-]{1,2}\s/.test(rest[rest.length - 1].trim())) source = rest.pop()!.trim().replace(/^[—–-]{1,2}\s*/, "");
  return `<figure class="apull"><blockquote>${rest.map((l) => inline(stripItalic(l))).join("<br/>")}</blockquote>${source ? `<figcaption>${inline(source)}</figcaption>` : ""}</figure>`;
}

function glanceCard(lines: string[]) {
  const rest = lines.filter((l) => l.trim());
  let title = "At a glance";
  if (rest.length && /^#+\s/.test(rest[0])) title = rest.shift()!.replace(/^#+\s*/, "");
  const cols = rest.map((l) => {
    const t = l.replace(/^\s*([•\-*]|\d+\.)\s+/, "");
    const m = t.match(/^\*\*(.+?)\*\*\s*[:—–-]?\s*(.*)$/) || t.match(/^([^:]{1,60}):\s*(.*)$/);
    return m ? { h: m[1], p: m[2] } : { h: "", p: t };
  });
  return `<aside class="aglance"><div class="ag-label">${inline(title)}</div><div class="ag-cols">${cols
    .map((c) => `<div class="ag-col">${c.h ? `<b>${inline(c.h)}</b>` : ""}${c.p ? `<p>${inline(c.p)}</p>` : ""}</div>`)
    .join("")}</div></aside>`;
}

export type ArticleHeading = { id: string; text: string; num: string };

export function renderArticle(md: string): { html: string; headings: ArticleHeading[]; words: number } {
  const src = (md || "").replace(/\r\n?/g, "\n");
  const lines = src.split("\n");
  const out: string[] = [];
  const headings: ArticleHeading[] = [];
  // Number the biggest heading level the article uses (## if any, otherwise ###).
  const numberLevel = /^##\s/m.test(src) ? 2 : 3;
  let n = 0;
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  const usedIds = new Set<string>();
  const numberedAt: number[] = []; // where each numbered heading sits in out[]

  const flushList = () => {
    if (!list) return;
    out.push(`<${list.type}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.type}>`);
    list = null;
  };
  const flushPara = () => {
    if (!para.length) return;
    const last = para[para.length - 1].trim();
    const devaLines = para.filter((l) => DEVA.test(l));
    const allDevaButLast = para.slice(0, -1).every((l) => DEVA.test(l));
    if (devaLines.length && devaLines.length === para.length && para.every((l) => !/[a-z]{3,}/i.test(l.replace(/\*/g, "")))) {
      out.push(verseCard(para)); // pure Devanāgarī lines
    } else if (para.length >= 2 && allDevaButLast && /^[*_].+[*_]$/.test(last)) {
      out.push(verseCard(para)); // Devanāgarī + *translation*
    } else {
      out.push(`<p>${para.map((l) => inline(l.trim())).join("<br/>")}</p>`);
    }
    para = [];
  };
  const flush = () => { flushPara(); flushList(); };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trimEnd();
    const t = line.trim();

    // ::: blocks
    const block = t.match(/^:::\s*(verse|quote|glance)\s*$/i);
    if (block) {
      flush();
      const body: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") { body.push(lines[i]); i++; }
      const kind = block[1].toLowerCase();
      out.push(kind === "verse" ? verseCard(body) : kind === "quote" ? quoteCard(body) : glanceCard(body));
      continue;
    }
    if (!t) { flush(); continue; }

    const h = t.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flush();
      const level = Math.min(Math.max(h[1].length, 2), 4);
      const text = h[2].trim();
      let id = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `section-${i}`;
      while (usedIds.has(id)) id += "-2";
      usedIds.add(id);
      if (level === numberLevel && !/^(sources|references|further reading|bibliography)$/i.test(text)) {
        n += 1;
        const num = String(n).padStart(2, "0");
        // "1. Adhilokam" → keep the words, drop the typed number
        const clean = text.replace(/^\d+[.)]\s+/, "");
        headings.push({ id, text: clean, num });
        numberedAt.push(out.length);
        out.push(`<h${level} id="${id}" class="anum"><span class="an" aria-hidden="true">${num}</span><span class="at">${inline(clean)}</span></h${level}>`);
      } else {
        out.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      }
      continue;
    }

    const img = t.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (img) {
      flush();
      const cap = img[1].trim();
      const src = esc(safeUrl(img[2]));
      // Tap to open the full picture (diagrams can be small on a phone).
      out.push(`<figure class="afig"><a href="${src}" target="_blank" rel="noopener" aria-label="Open the full picture"><img src="${src}" alt="${esc(cap)}" loading="lazy"/></a>${cap ? `<figcaption>${inline(cap)}</figcaption>` : ""}</figure>`);
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { flush(); out.push("<hr/>"); continue; }

    if (t.startsWith(">")) {
      flush();
      const q: string[] = [t.replace(/^>\s?/, "")];
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith(">")) q.push(lines[++i].trim().replace(/^>\s?/, ""));
      out.push(`<blockquote>${q.map(inline).join("<br/>")}</blockquote>`);
      continue;
    }

    const li = t.match(/^([•\-–*]|\d+[.)])\s+(.*)$/);
    if (li && !(li[1] === "*" && /\*$/.test(t))) {
      flushPara();
      const type = /\d/.test(li[1]) ? "ol" : "ul";
      if (list && list.type !== type) flushList();
      if (!list) list = { type, items: [] };
      list.items.push(li[2]);
      continue;
    }

    flushList();
    para.push(line);
  }
  flush();

  // "In this article": a quiet, folded contents list after the opening section (before the 2nd numbered heading).
  if (headings.length >= 4) {
    const toc = `<nav class="atoc" aria-label="In this article"><details><summary><span>In this article</span><small>${headings.length} sections</small></summary><ol>${headings
      .map((h) => `<li><a href="#${h.id}"><span class="tn">${h.num}</span>${inline(h.text)}</a></li>`)
      .join("")}</ol></details></nav>`;
    out.splice(numberedAt[1], 0, toc);
  }

  const words = src.replace(/[#*_>:•\-\[\]()!]/g, " ").split(/\s+/).filter(Boolean).length;
  return { html: out.join("\n"), headings, words };
}

/** Minutes to read: about 200 words a minute (Sanskrit slows readers down). */
export const readMinutes = (words: number) => Math.max(1, Math.round(words / 200));
