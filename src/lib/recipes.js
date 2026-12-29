import * as cheerio from "cheerio";
import { cache } from "react";

const BASE = "https://actu.m6.fr";
const LISTING = `${BASE}/emissions/tous-en-cuisine`;
const MAX_PAGES = 15;

const CAZ_BASE = "https://www.cuisineaz.com";
const CAZ_PORTALS = [
  "https://www.cuisineaz.com/tous-en-cuisine/recettes-saison-1-avec-cyril-lignac-p1112",
  "https://www.cuisineaz.com/tous-en-cuisine/recettes-saison-2-avec-cyril-lignac-p1114",
  "https://www.cuisineaz.com/tous-en-cuisine/recettes-saison-3-avec-cyril-lignac-p1115",
  "https://www.cuisineaz.com/tous-en-cuisine/recettes-saison-4-avec-cyril-lignac-p1116",
  "https://www.cuisineaz.com/tous-en-cuisine/recettes-saison-5-avec-cyril-lignac-p1117",
  "https://www.cuisineaz.com/tous-en-cuisine/tous-en-cuisine-menus-de-fetes-p417",
  "https://www.cuisineaz.com/tous-en-cuisine-menus-de-fetes-decembre-2024-p1603",
  "https://www.cuisineaz.com/tous-en-cuisine-saison-8-p1703",
  "https://www.cuisineaz.com/tous-en-cuisine-special-rentree-2025-p1770",
  "https://www.cuisineaz.com/tous-en-cuisine-avec-cyril-lignac-les-recettes-en-direct-p395",
];
const MONTHS = {
  janvier: 1,
  fevrier: 2,
  mars: 3,
  avril: 4,
  mai: 5,
  juin: 6,
  juillet: 7,
  aout: 8,
  septembre: 9,
  octobre: 10,
  novembre: 11,
  decembre: 12,
};
const MON_LIST =
  "janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre";
const WDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const UA = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
  accept: "text/html,application/xhtml+xml",
};

async function fetchHtml(url) {
  try {
    const res = await fetch(url, {
      headers: UA,
      next: { revalidate: 604800 },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function abs(url, base = BASE) {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  if (url.startsWith("//")) return "https:" + url;
  if (url.startsWith("/")) return base + url;
  return base + "/" + url;
}

function cleanText(s) {
  return (s || "")
    .replace(/\s+/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&rsquo;|&lsquo;|&#39;/g, "'")
    .replace(/&laquo;|&raquo;/g, '"')
    .replace(/&eacute;/g, "é")
    .replace(/&egrave;/g, "è")
    .replace(/&ecirc;/g, "ê")
    .replace(/&agrave;/g, "à")
    .replace(/&ucirc;/g, "û")
    .replace(/&ocirc;/g, "ô")
    .replace(/&iuml;/g, "ï")
    .replace(/&ccedil;/g, "ç")
    .trim();
}

export function slugFromUrl(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || parts[parts.length - 2] || "";
    return last.replace(/\.aspx$/i, "");
  } catch {
    return String(url || "")
      .split("/")
      .filter(Boolean)
      .pop()
      ?.replace(/\.aspx$/i, "") || String(url);
  }
}

function parseFrenchDate(s) {
  // dd/mm/yyyy
  const m = (s || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const iso = (s || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

function normalizeText(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function pad(n) {
  return String(n).padStart(2, "0");
}
function isoDate(y, m, d) {
  return `${y}-${pad(m)}-${pad(d)}`;
}
function diffDays(a, b) {
  return Math.round((new Date(a + "T12:00:00Z") - new Date(b + "T12:00:00Z")) / 86400000);
}
function addDays(s, n) {
  const d = new Date(s + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function wdayOf(s) {
  return WDAYS[new Date(s + "T12:00:00Z").getUTCDay()];
}

function parseBlockDateText(hdr) {
  const h = normalizeText(hdr);
  const idx = h.search(/recettes?\s+du\s+/);
  if (idx < 0) return null;
  const after = h.slice(idx).replace(/^recettes?\s+du\s+/, "");
  const wdMatch = after.trim().match(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/);
  const wd = wdMatch ? wdMatch[1] : null;
  const s = after
    .replace(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const re = new RegExp(
    `^(\\d{1,2})(?:er)?(?:\\s+(${MON_LIST}))?(?:\\s+(20\\d{2}))?(?:\\s+au\\s+(\\d{1,2})(?:er)?\\s+(${MON_LIST})(?:\\s+(20\\d{2}))?)?`
  );
  const m = s.match(re);
  if (!m) return null;
  const m1 = m[2] ? MONTHS[m[2]] : null;
  const m2 = m[5] ? MONTHS[m[5]] : null;
  if (!m1 && !m2) return null;
  return {
    d1: Number(m[1]),
    m1: m1 || m2,
    y1: m[3] ? Number(m[3]) : null,
    d2: m[4] ? Number(m[4]) : null,
    m2: m2 || m1,
    y2: m[6] ? Number(m[6]) : null,
    wd,
  };
}

function resolveSeq(rawList, blockImgYears) {
  const n = rawList.length;
  const out = new Array(n).fill(null);
  function build(y1, r) {
    const y2 = r.d2 ? r.y2 || (r.m2 < r.m1 ? y1 + 1 : y1) : y1;
    const s = isoDate(y1, r.m1, r.d1);
    const e = r.d2 ? isoDate(y2, r.m2, r.d2) : s;
    return { start: s, end: e };
  }
  for (let i = 0; i < n; i++) {
    const r = rawList[i];
    if (!r) continue;
    const y1 = r.y1 || r.y2;
    if (y1) {
      const b = build(y1, r);
      if (b && diffDays(b.end, b.start) >= 0 && diffDays(b.end, b.start) <= 14) out[i] = b;
    }
  }
  for (let i = 0; i < n; i++) {
    if (out[i] || !rawList[i]) continue;
    const r = rawList[i];
    let before = null;
    let after = null;
    for (let j = i - 1; j >= 0; j--) if (out[j]) { before = out[j]; break; }
    for (let j = i + 1; j < n; j++) if (out[j]) { after = out[j]; break; }
    const imgY = (blockImgYears[i] || [])[0];
    const baseY = imgY || (before ? Number(before.start.slice(0, 4)) : after ? Number(after.end.slice(0, 4)) : 2020);
    let best = null;
    const candidates = new Set([baseY - 1, baseY, baseY + 1, ...(blockImgYears[i] || [])]);
    for (const y of [...candidates]) {
      const b = build(y, r);
      if (!b || diffDays(b.end, b.start) < 0 || diffDays(b.end, b.start) > 14) continue;
      let score = 0;
      if (before && after) {
        const lo = before.start < after.start ? before.start : after.start;
        const hi = before.end > after.end ? before.end : after.end;
        if (b.end < lo) score += 10000 + diffDays(lo, b.end);
        if (b.start > hi) score += 10000 + diffDays(b.start, hi);
        score += Math.min(Math.abs(diffDays(b.start, before.end)), Math.abs(diffDays(b.start, after.start)));
        score += Math.min(Math.abs(diffDays(b.end, before.start)), Math.abs(diffDays(b.end, after.end)));
      } else if (before) {
        score += Math.abs(diffDays(b.start, before.start));
      } else if (after) {
        score += Math.abs(diffDays(b.end, after.end));
      }
      if (imgY && y !== imgY) score += 300;
      if (r.wd && wdayOf(b.start) !== r.wd) score += 150;
      if (!best || score < best.score) best = { ...b, score };
    }
    if (best) out[i] = { start: best.start, end: best.end };
  }
  return out;
}

function isGoodBlockHeader(hdr) {
  const h = normalizeText(hdr || "");
  if (!h) return false;
  if (/prefere|meilleures recettes|vos recettes preferees|toutes les recettes de noel|ensemble de tous en cuisine/.test(h)) return false;
  return /recette/.test(h) || /du\s+\d/.test(h);
}

function weekdaysIn(start, end) {
  const out = [];
  const span = diffDays(end, start) + 1;
  for (let i = 0; i < span; i++) {
    const d = addDays(start, i);
    const dow = new Date(d + "T12:00:00Z").getUTCDay();
    if (span > 1 && (dow === 0 || dow === 6)) continue;
    out.push(d);
  }
  return out.length ? out : [start];
}

function extractKeywordDate(keywords, datePublished, occs) {
  const segs = String(keywords || "").split(",");
  for (const seg of segs) {
    const nseg = normalizeText(seg);
    if (!nseg.includes("tous en cuisine")) continue;
    const re = new RegExp(
      `(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)?\\s*(\\d{1,2})(?:er)?\\s+(${MON_LIST})(?:\\s+(20\\d{2}))?`
    );
    const m = nseg.match(re);
    if (!m) continue;
    const wd = m[1] || null;
    const d = Number(m[2]);
    const mo = MONTHS[m[3]];
    if (!mo) continue;
    const years = [];
    if (m[4]) years.push(Number(m[4]));
    if (datePublished) {
      const y = Number(datePublished.slice(0, 4));
      const dm = Number(datePublished.slice(5, 7));
      const dd = Number(datePublished.slice(8, 10));
      if (dm === mo && Math.abs(dd - d) <= 4) years.push(y);
      years.push(y);
    }
    for (const o of occs) {
      if (o.range) {
        const y = Number(o.range.start.slice(0, 4));
        years.push(y, y + 1);
      }
    }
    for (const y of [...new Set(years)]) {
      const cand = isoDate(y, mo, d);
      const nearPub = datePublished && Math.abs(diffDays(cand, String(datePublished).slice(0, 10))) <= 20;
      const inRange = occs.some((o) => o.range && cand >= o.range.start && cand <= o.range.end);
      const wOk = wd ? wdayOf(cand) === wd : true;
      if (wOk && (nearPub || inRange || m[4])) return cand;
    }
  }
  return null;
}

function hasSpecificTecKeyword(keywords, name) {
  const k = normalizeText(keywords || "");
  const n = normalizeText(name || "");
  if (/saison\s*\d+\s+de\s+tous\s+en\s+cuisine/.test(k)) return true;
  if (/recette du\s+(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+\d{1,2}/.test(k)) return true;
  if (/tous en cuisine/.test(k) && /\b\d{1,2}(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(k)) return true;
  // title-based fallback (rare): "Tous en cuisine ... : la recette du ..."
  if (/tous en cuisine/.test(n) && /recette du\s+(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/.test(n)) return true;
  return false;
}

function mapCuisineAzCategory(recipeCategory, title, excerpt) {
  const c = normalizeText(recipeCategory || "");
  if (c === "entree" || c.includes("entree")) return "Entrée";
  if (c === "dessert" || c.includes("dessert")) return "Dessert";
  if (c === "plat principal" || c.includes("plat principal") || c === "plat") return "Plat";
  if (c === "aperitif" || c.includes("aperitif") || c.includes("apero")) return "Amuse-bouche";
  if (c === "accompagnement" || c.includes("accompagnement")) return "Plat";
  if (c === "petit-dejeuner" || c.includes("petit dejeuner")) return "Entrée";
  if (c === "boisson" || c.includes("boisson") || c.includes("cocktail")) return "Amuse-bouche";
  if (c.includes("sauce") || c.includes("condiment")) return "Plat";
  return inferCategory({ title, slug: "", excerpt: excerpt || "" });
}

const BAD_TITLE =
  /^(?:cyril lignac|tous en cuisine|facile|conviviale|plat mijot[ée]|recette|rapide|gourmande|originale)$/i;

function cleanRecipeTitle(name) {
  const original = cleanText(name || "");
  let t = original;
  if (!t) return t;

  const stripShow = (s) =>
    s
      .replace(/\s*[(\[][^)\]]*\b(?:tous en cuisine|m6|cyril lignac)\b[^)\]]*[)\]]\s*$/i, "")
      .trim()
      .replace(/\s+(?:de\s+son\s+émission|de\s+l['’]émission|extraites?\s+de|dans)\s+[“"]?tous en cuisine[”"]?(?:\s+(?:du|de|ce|des)\s+.*)?$/i, "")
      .trim();

  t = stripShow(t);

  // Colon patterns: prefer the dish side
  const colon = t.match(/^(.+?)\s*:\s*(.+)$/);
  if (colon) {
    const left = colon[1].trim();
    const right = colon[2].trim();
    const l = left.toLowerCase();
    const r = right.toLowerCase();
    const dishPrefix =
      /^(?:tous en cuisine|cyril lignac|recette|dessert|entr[ée]e|plat|amuse-bouche|ap[ée]ritif)\b/i.test(
        left
      ) || /cyril lignac/i.test(left);
    if (right.length >= 8 && !/liste des ingr|menus? de f/i.test(r) && (dishPrefix || /\btous en cuisine\b|cyril lignac|recette/i.test(l))) {
      if (
        /^(?:la |sa |ses |les )?recettes?\s+(?:de|du|des|de la|d['’]|au|aux)\s+(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+\d{1,2}\b/i.test(
          right
        )
      ) {
        // "… : la recette du jeudi 9 juillet" → the dish is on the left
        t = left;
      } else if (/^(?:la |sa |ses |les )?recettes?\s+(?:de|du|des|de la|d['’]|au|aux)\s+/i.test(right)) {
        t = right.replace(
          /^(?:la |sa |ses |les )?recettes?\s+(?:de|du|des|de la|d['’]|au|aux)\s+/i,
          ""
        );
      } else if (
        dishPrefix &&
        !/recette du\s+(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/i.test(right)
      ) {
        t = right;
      }
    } else if (
      (/\btous en cuisine\b|recette du\s+(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/i.test(
        right
      ) ||
        /\bde cyril lignac\b/i.test(right)) &&
      left.length >= 8
    ) {
      t = left;
    }
  }

  // Strip show / author prefixes
  t = t
    .replace(
      /^tous en cuisine\s*(?:avec\s+cyril\s+lignac\s*)?(?:menus?\s+de\s+f[êe]tes?\s*)?(?:du\s+\d{1,2}(?:er)?\s+[A-Za-zÀ-ÿ]+\s*(?:\d{4})?\s*:?\s*)?/i,
      ""
    )
    .trim();
  t = t
    .replace(
      /^cyril\s+lignac\s*(?:d[ée]voile|d[ée]couvrez|propose|signe|partage|r[ée]v[èe]le)?\s*(?:sa|ses|la|le|une)?\s*recettes?\s*(?:secr[èe]te\s*)?(?:de|du|des|de la|d['’]|au|aux)\s+/i,
      ""
    )
    .trim();
  t = t
    .replace(/^cyril\s+lignac\s*:\s*(?:sa|ses|la|le)?\s*recettes?\s*(?:de|du|des|de la|d['’]|au|aux)\s+/i, "")
    .trim();
  t = t
    .replace(/^(?:d[ée]couvrez|retrouvez|savourez|essayez|testez)\s+(?:la\s+|le\s+|les\s+|sa\s+|ses\s+)?recettes?\s+(?:de|du|des|de la|d['’]|au|aux)\s+/i, "")
    .trim();
  t = t.replace(/^(?:cette|la|le|les|sa|ses|une)\s+recettes?\s+(?:de|du|des|de la|d['’]|au|aux)\s+/i, "").trim();
  t = t.replace(/^recettes?\s+(?:de|du|des|de la|d['’]|au|aux|facile\s+de\s+cyril\s+lignac\s*:)\s*/i, "").trim();
  t = t.replace(/^cyril\s+lignac\s*(?:de|du|des|d['’]|pour\s+sublimer\s+une|fa[çc]on|:)\s*/i, "").trim();
  t = t.replace(/^sa\s+recettes?\s+(?:de|du|des|d['’])\s*/i, "").trim();
  t = t.replace(/^cyril\s+lignac\s+r[ée]v[èe]le\s+les\s+secrets\s+de\s+(?:sa|ses|la|le)\s+/i, "").trim();

  // Strip trailing qualifiers (order matters: parenthetical & predicate before author)
  t = t.replace(/\s+est\s+tout\s+simplement\s+excellente\s*$/i, "").trim();
  t = stripShow(t);
  t = t.replace(/\s+(?:de|par|fa[çc]on|[-–—])\s*Cyril\s+Lignac\s*$/i, "").trim();
  t = t.replace(/\s+["«]?Cyril Lignac["»]?\s*$/i, "").trim();
  t = t.replace(/\s+de\s+l['’]émission\s+.*$/i, "").trim();
  t = t.replace(/^[\s:–—-]+|[\s:–—-]+$/g, "");

  if (t.length < 4 || BAD_TITLE.test(t)) t = original;
  return t.charAt(0).toLocaleUpperCase("fr") + t.slice(1);
}

function cleanCuisineAzIngredient(qte, label) {
  let q = cleanText(qte || "").replace(/\s+/g, " ");
  let l = cleanText(label || "").replace(/\s+/g, " ");
  // normalize weird quantity words
  q = q.replace(/^Quelques?\s+/i, "Quelques ");
  // cases like label "2 Tomates" qte "Quelques"
  if (/^\d+/.test(l) && /quelques|un peu|poignée|une pincée/i.test(q)) {
    // keep as-is but avoid duplicate number weirdness
  }
  if (!l && !q) return null;
  // strip nav junk safety
  if (/<img|\.svg\b|https?:\/\//i.test(l + " " + q)) return null;
  if (!l) return q || null;
  if (!q) return l;
  // "4 pièce(s) Pomme" case shouldn't happen because we pass separately; but be safe
  // avoid "Quelques 2 Tomates" style duplication
  const qNorm = q.toLowerCase();
  const lNorm = l.toLowerCase();
  if (qNorm === lNorm) return l;
  // CuisineAZ occasionally drops the unit on numeric quantities; restore it conservatively
  if (/^\d+(?:[.,]\d+)?$/.test(q) && Number(q.replace(",", ".")) >= 20) {
    const ll = normalizeText(l);
    if (/\b(eau|lait|cr[èe]me|huile|vin|bouillon|jus|caf[ée]|th[ée])\b/.test(ll)) q = `${q} cl`;
    else if (/\b(farine|beurre|sucre|chocolat|poudre|amande|noisette|riz|semoule|ma[ïi]z|cacao|miel|confiture|sauce)\b/.test(ll)) q = `${q} g`;
  }
  // quantity first looks natural in French
  return `${q} ${l}`.replace(/\s+/g, " ").trim();
}

function dishKey(title) {
  let t = normalizeText(title);
  if (t.includes(":")) {
    const after = t.split(":").pop();
    if (after && after.length > 8) t = after;
  }
  t = t
    .replace(/tous en cuisine/g, " ")
    .replace(/menus? de fetes?/g, " ")
    .replace(/avec cyril lignac/g, " ")
    .replace(/cyril lignac/g, " ")
    .replace(/\bde cyril\b/g, " ")
    .replace(/\bfacon\b/g, " ")
    .replace(/\bla recette (?:du|de|des|de la|d)\b/g, " ")
    .replace(/\brecette\s+(?:de|des|du|de la|d)\b/g, " ")
    .replace(/^recette\s*/g, " ")
    .replace(/\bdu\s+\d{1,2}(?:er)?\s+[a-z]+\s*(?:\d{4})?\b/g, " ")
    .replace(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/g, " ")
    .replace(/\b(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/g, " ")
    .replace(/\b(20\d{2})\b/g, " ")
    .replace(/\b(le|la|les|des|du|de|d|au|aux|et|a|en|avec|sans|sur)\b/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t;
}

function isSameDish(a, b) {
  const ka = dishKey(a.title);
  const kb = dishKey(b.title);
  if (!ka || !kb || Math.min(ka.length, kb.length) < 8) return false;
  if (ka === kb) return true;
  if (
    (ka.includes(kb) || kb.includes(ka)) &&
    Math.min(ka.length, kb.length) >= 16
  )
    return true;
  // token overlap: only very close matches to avoid collapsing distinct dishes
  const A = new Set(ka.split(" ").filter((w) => w.length > 2));
  const B = new Set(kb.split(" ").filter((w) => w.length > 2));
  if (!A.size || !B.size) return false;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  const ratio = inter / Math.min(A.size, B.size);
  return ratio >= 0.92 && inter >= 3;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      try {
        out[idx] = await fn(items[idx], idx);
      } catch {
        out[idx] = null;
      }
    }
  });
  await Promise.all(workers);
  return out;
}


async function scrapeM6Recipes() {
  const seen = new Set();
  const recipes = [];

  const pageNums = Array.from({ length: MAX_PAGES }, (_, i) => i + 1);
  const pages = await Promise.all(
    pageNums.map((n) => fetchHtml(n === 1 ? LISTING : `${LISTING}/page/${n}`))
  );

  for (const html of pages) {
    if (!html) continue;
    const $ = cheerio.load(html);

    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") || "";
      if (!href.includes("actu.m6.fr/")) return;
      if (!/\/(recettes|divertissement)\//.test(href)) return;
      if (!href.includes("tous-en-cuisine")) return;
      if (href.includes("/page/")) return;
      const url = href.split("#")[0];
      if (seen.has(url)) return;

      const postCard = $(el).closest(".post_card").first();
      const card = postCard.length ? postCard : $(el).closest("article, li, .post, .card, div");
      // Prefer the card's title link / image alt over generic tag labels ("Facile", "Cyril Lignac", ...)
      const candidates = [
        cleanText(card.find("a.linkTitle").first().text()),
        cleanText(card.find("img").first().attr("alt") || ""),
        cleanText($(el).attr("aria-label") || ""),
        cleanText(card.find("h2, h3, h4").first().text()),
        cleanText($(el).text()),
      ];
      const title = candidates.find((t) => t.length >= 15 && !t.startsWith("<") && !BAD_TITLE.test(t));
      if (!title) return;

      // Exclude ingredient shopping lists, menus, news & video roundups (not individual recipes)
      if (
        /liste des ingr[ée]dients|les ingr[ée]dients (?:de|des|pour)|menus? de f[êe]tes|le top des recettes|vid[ée]o\s*:|ses \d+ recettes|[-–—:]\s*les recettes\b|^les recettes\b|l['’]émission culinaire|revient d[èe]s le|tout savoir sur la nouvelle saison|s['’]engage avec les restos|passe en mode coupe du monde/i.test(
          title
        )
      )
        return;

      seen.add(url);

      let image = null;
      const img = card.find("img").first();
      image = img.attr("data-src") || img.attr("data-lazy-src") || img.attr("src") || null;
      if (image && (image.includes("data:image/svg") || image.startsWith("data:"))) {
        image = img.attr("data-lazy-src") || img.attr("data-src") || img.attr("data-original") || null;
      }
      image = abs(image, BASE);

      let date = null;
      const timeEl = card.find("time").first();
      if (timeEl.length) {
        date = timeEl.attr("datetime") || cleanText(timeEl.text()) || null;
      }
      if (!date) {
        const m = card.text().match(/Publié le\s*(\d{2}\/\d{2}\/\d{4})/);
        if (m) date = m[1];
      }

      let excerpt = "";
      const p = card.find("p").first().text();
      if (p) excerpt = cleanText(p).slice(0, 220);

      recipes.push({
        url,
        slug: slugFromUrl(url),
        title: cleanRecipeTitle(title),
        image,
        date: parseFrenchDate(date) || date,
        excerpt,
        source: "m6",
        sourceLabel: "M6 / actu.m6.fr",
      });
    });
  }

  const bySlug = new Map();
  for (const r of recipes) {
    const existing = bySlug.get(r.slug);
    if (!existing) bySlug.set(r.slug, r);
    else {
      if (!existing.image && r.image) existing.image = r.image;
      if (!existing.date && r.date) existing.date = r.date;
      if (!existing.excerpt && r.excerpt) existing.excerpt = r.excerpt;
      if (r.title.length > existing.title.length && r.title.length < 180) existing.title = r.title;
    }
  }

  return Array.from(bySlug.values()).map((r) => ({
    ...r,
    date: parseFrenchDate(r.date) || r.date,
    category: inferCategory(r),
  }));
}

function parseJsonLdRecipe($) {
  const scripts = $('script[type="application/ld+json"]').map((_, s) => $(s).text()).get();
  for (const raw of scripts) {
    try {
      const j = JSON.parse(raw);
      const nodes = Array.isArray(j) ? j : j["@graph"] ? j["@graph"] : [j];
      for (const n of nodes) {
        if (!n) continue;
        const type = n["@type"];
        const types = Array.isArray(type) ? type : [type];
        if (types.includes("Recipe")) return n;
      }
    } catch {}
  }
  return null;
}

function extractCuisineAzIngredients($) {
  const items = [];
  $("section.ingredients li.ingredient_item, li.ingredient_item").each((_, li) => {
    const label = cleanText(
      $(li).find(".ingredient_label").first().text() ||
        $(li).find('[class*="ingredient_label"]').first().text()
    );
    let qte = cleanText(
      $(li).find(".ingredient_qte").first().text() ||
        $(li).find('[class*="ingredient_qte"]').first().text()
    );
    let line = cleanCuisineAzIngredient(qte, label);
    if (!line) {
      const raw = cleanText($(li).text());
      if (raw && raw.length < 180) line = raw;
    }
    if (line) items.push(line);
  });
  return [...new Set(items)].filter(Boolean);
}

function extractCuisineAzSteps(recipeJson, $) {
  const out = [];
  const instructions = recipeJson?.recipeInstructions;
  const pushText = (t) => {
    const text = cleanText(String(t || "").replace(/<[^>]+>/g, " "));
    if (text && text.length > 10) out.push(text);
  };
  if (Array.isArray(instructions)) {
    for (const it of instructions) {
      if (!it) continue;
      if (typeof it === "string") pushText(it);
      else if (it["@type"] === "HowToSection" && Array.isArray(it.itemListElement)) {
        for (const step of it.itemListElement) pushText(step?.text || step?.name || "");
      } else pushText(it.text || it.name || "");
    }
  } else if (typeof instructions === "string") {
    instructions.split(/\n+/).forEach(pushText);
  }
  if (!out.length) {
    $(".recipe_preparation .preparation_steps p, .recipe-preparation__step, [class*='preparation'] li").each((_, el) => {
      pushText($(el).text());
    });
  }
  return out.map((text, i) => ({ title: `Étape ${i + 1}`, text }));
}

function parseCuisineAzRecipePage(html, url, meta = {}) {
  const $ = cheerio.load(html);
  const json = parseJsonLdRecipe($) || {};
  const name = cleanRecipeTitle(json.name || $("h1").first().text() || meta.title || "Recette");
  const desc = cleanText(json.description || $('meta[name="description"]').attr("content") || meta.excerpt || "");
  let image =
    (typeof json.image === "string"
      ? json.image
      : Array.isArray(json.image)
        ? json.image[0]?.url || json.image[0]
        : json.image?.url) ||
    $('meta[property="og:image"]').attr("content") ||
    meta.image ||
    null;
  if (image) image = abs(String(image).replace(/\/\d+x\d+\//, "/1200x1200/"), CAZ_BASE);

  let ingredients = extractCuisineAzIngredients($);
  if (!ingredients.length && Array.isArray(json.recipeIngredient)) {
    ingredients = json.recipeIngredient
      .map((x) => cleanText(String(x)))
      .filter((x) => x && x.length < 180);
  }
  const steps = extractCuisineAzSteps(json, $);
  const recipeCategory = json.recipeCategory || meta.recipeCategory || "";
  const keywords = Array.isArray(json.keywords) ? json.keywords.join(", ") : (json.keywords || meta.keywords || "");
  const datePublished = String(json.datePublished || meta.datePublished || "").slice(0, 10) || null;
  const category = mapCuisineAzCategory(recipeCategory, name, desc);
  return {
    url,
    slug: slugFromUrl(url),
    title: name,
    image,
    date: meta.date || parseFrenchDate(datePublished) || datePublished || null,
    excerpt: desc.slice(0, 220),
    description: desc,
    ingredients,
    steps,
    category,
    recipeCategory,
    keywords,
    datePublished,
    source: "cuisineaz",
    sourceLabel: "CuisineAZ",
    sourceUrl: url,
  };
}

async function scrapeCuisineAzRecipes(m6Recipes) {
  const candidateOcc = new Map(); // url -> {url, occs:[]}
  const addOcc = (url, occ) => {
    if (!url) return;
    if (!/^https?:\/\/www\.cuisineaz\.com\/recettes\/[^/]+\.aspx$/.test(url)) return;
    if (url.includes("/diaporamas/")) return;
    const cur = candidateOcc.get(url) || { url, occs: [] };
    if (occ) cur.occs.push(occ);
    candidateOcc.set(url, cur);
  };

  const portalPages = await Promise.all(CAZ_PORTALS.map((u) => fetchHtml(u)));
  for (let pi = 0; pi < CAZ_PORTALS.length; pi++) {
    const html = portalPages[pi];
    if (!html) continue;
    const $ = cheerio.load(html);
    const secs = $(".area-main section.agg_block").toArray();
    const headers = secs.map((s) =>
      $(s).find(".header_aggregate_content").first().text().replace(/\s+/g, " ").trim()
    );
    const blockImgYears = secs.map((sec) => {
      const ys = [];
      $(sec)
        .find("article.tile img")
        .each((_, im) => {
          const src = $(im).attr("src") || $(im).attr("data-src") || "";
          const m = src.match(/\/(\d{4})\/(\d{2})\/(\d{2})\//);
          if (m) ys.push(Number(m[1]));
        });
      return ys.length ? [Number(ys.sort((a, b) => a - b)[Math.floor(ys.length / 2)])] : [];
    });
    const seq = resolveSeq(headers.map(parseBlockDateText), blockImgYears);

    secs.forEach((sec, si) => {
      const hdr = headers[si] || "";
      const range = seq[si];
      const good = isGoodBlockHeader(hdr) && !!range;
      const tiles = $(sec)
        .find("article.tile")
        .toArray()
        .filter((t) => {
          const href = $(t).find("a.article_link").attr("href") || $(t).find("a[href]").first().attr("href") || "";
          return href.startsWith("/recettes/");
        });
      tiles.forEach((t, idx) => {
        const href = $(t).find("a.article_link").attr("href") || $(t).find("a[href]").first().attr("href") || "";
        const url = abs(href, CAZ_BASE);
        const img = $(t).find("img").first().attr("src") || $(t).find("img").first().attr("data-src") || "";
        addOcc(url, good ? { hdr, range, idx, count: tiles.length, img } : null);
      });
    });

    // also collect obvious direct recette links in area-main (including live portal where agg blocks may be empty)
    $(".area-main a[href*='/recettes/']").each((_, a) => {
      const href = $(a).attr("href") || "";
      if (/^\/recettes\/[^/]+-\d+\.aspx$/.test(href)) addOcc(abs(href, CAZ_BASE), null);
    });
  }

  // 2) search pages for explicit "tous en cuisine" recipes
  const searchUrls = Array.from({ length: 31 }, (_, i) =>
    `${CAZ_BASE}/recettes/recherche_terme.aspx?recherche=%22tous%20en%20cuisine%22${i === 0 ? "" : `&page=${i + 1}`}`
  );
  const searchPages = await mapLimit(searchUrls, 6, (u) => fetchHtml(u));
  for (const html of searchPages) {
    if (!html) continue;
    const $ = cheerio.load(html);
    $(".area-main a[href^='/recettes/']").each((_, a) => {
      const href = $(a).attr("href") || "";
      if (!/^\/recettes\/[^/]+-\d+\.aspx$/.test(href)) return;
      const txt = cleanText($(a).closest("article, li, div").first().text());
      if (/tous en cuisine/i.test(txt) || /cyril lignac/i.test(txt)) addOcc(abs(href, CAZ_BASE), null);
    });
  }

  const candidates = [...candidateOcc.values()];
  const parsed = await mapLimit(candidates, 10, async (c) => {
    const html = await fetchHtml(c.url);
    if (!html) return null;
    return parseCuisineAzRecipePage(html, c.url, { occs: c.occs });
  });

  const m6BySlug = new Set((m6Recipes || []).map((r) => r.slug));
  const m6List = (m6Recipes || []).map((r) => ({
    ...r,
    _date: parseFrenchDate(r.date) || r.date || null,
  }));

  const kept = [];
  for (let i = 0; i < parsed.length; i++) {
    const r = parsed[i];
    if (!r) continue;
    const c = candidates[i];
    const occs = c?.occs || [];
    const goodOccs = occs.filter((o) => o && o.range && isGoodBlockHeader(o.hdr));
    const specific =
      hasSpecificTecKeyword(r.keywords, r.title) ||
      (/tous en cuisine/i.test(r.title) && /recette du|menus? de fetes?/i.test(r.title));
    const inDatedBlock = goodOccs.length > 0;

    // inclusion rule: specific TEC OR in dated TEC weekly block
    if (!(specific || inDatedBlock)) continue;

    // date assignment
    const pub = r.datePublished || null;
    let date = null;
    const kwDate = extractKeywordDate(r.keywords, pub, occs);
    if (kwDate) date = kwDate;
    if (!date && goodOccs.length) {
      const occ = [...goodOccs].sort(
        (a, b) => diffDays(a.range.end, a.range.start) - diffDays(b.range.end, b.range.start) || a.idx - b.idx
      )[0];
      const im = String(occ.img || "").match(/\/(\d{4})\/(\d{2})\/(\d{2})\//);
      if (im) {
        const imgDate = `${im[1]}-${im[2]}-${im[3]}`;
        if (imgDate >= occ.range.start && imgDate <= occ.range.end) date = imgDate;
      }
      if (!date) {
        const wd = weekdaysIn(occ.range.start, occ.range.end);
        const nDays = Math.min(wd.length, Math.max(1, Math.ceil(occ.count / 2)));
        const dayIdx = Math.min(nDays - 1, Math.floor((occ.idx * nDays) / Math.max(1, occ.count)));
        date = wd[Math.min(wd.length - 1, dayIdx)] || occ.range.start;
      }
    }
    if (!date && pub) {
      if (specific || occs.some((o) => o?.range && pub >= o.range.start && pub <= o.range.end)) {
        date = parseFrenchDate(pub) || pub;
      }
    }
    if (!date && goodOccs.length) date = goodOccs[0].range.start;
    if (!date) continue;
    r.date = date;

    // avoid colliding slug with M6 by prefixing only on collision
    if (m6BySlug.has(r.slug)) r.slug = `caz-${r.slug}`;

    // dedupe against M6 (same dish around same time): prefer M6
    const rDate = parseFrenchDate(r.date) || r.date;
    const dupM6 = m6List.find((m) => {
      if (!m._date || !rDate) return false;
      const dd = Math.abs(diffDays(rDate, m._date));
      if (dd > 21) return false;
      return isSameDish(r, m);
    });
    if (dupM6) continue;

    if (!r.title || r.title.length < 5) continue;
    kept.push(r);
  }

  // dedupe within CuisineAZ
  const bySlug = new Map();
  for (const r of kept) {
    const ex = bySlug.get(r.slug);
    if (!ex) {
      bySlug.set(r.slug, r);
      continue;
    }
    if ((!ex.ingredients || ex.ingredients.length < 3) && r.ingredients?.length) ex.ingredients = r.ingredients;
    if ((!ex.steps || ex.steps.length < 2) && r.steps?.length) ex.steps = r.steps;
    if (!ex.image && r.image) ex.image = r.image;
    if (!ex.description && r.description) ex.description = r.description;
  }
  const deduped = [];
  const seenDish = [];
  for (const r of bySlug.values()) {
    const d = parseFrenchDate(r.date) || r.date;
    const prev = seenDish.find((x) => Math.abs(diffDays(d, x._d)) <= 3 && isSameDish(r, x));
    if (prev) {
      const score = (x) => (x.ingredients?.length || 0) + (x.steps?.length || 0) * 2 + (x.image ? 1 : 0);
      if (score(r) > score(prev)) {
        const idx = deduped.indexOf(prev);
        if (idx >= 0) deduped[idx] = r;
        Object.assign(prev, r, { _d: d });
      }
      continue;
    }
    r._d = d;
    seenDish.push(r);
    deduped.push(r);
  }

  return deduped.map(({ _d, recipeCategory, keywords, datePublished, occs, ...r }) => ({
    ...r,
    date: parseFrenchDate(r.date) || r.date,
    source: r.source || "cuisineaz",
    sourceLabel: r.sourceLabel || "CuisineAZ",
  }));
}

export function inferCategory(r) {
  const t = normalizeText(`${r.title || ""} ${r.slug || ""} ${r.excerpt || ""} ${r.description || ""}`);
  const has = (...ws) => ws.some((w) => t.includes(normalizeText(w)));

  const sweet = has(
    "chocolat","gateau","biscuit","cookie","brownie","crumble","mousse",
    "tiramisu","creme brulee","glace","sorbet","clafoutis","financier",
    "madeleine","buche","galette des rois","pain perdu","pancake","beignet",
    "compote","riz au lait","ile flottante","eclair","macaron","meringue",
    "fraisier","charlotte","panna cotta","crepe sucree","gaufre","donut",
    "chouquette","tarte aux pommes","tarte aux poires","tarte aux fraises",
    "tarte au citron","tarte tatin","tarte fine aux fruits","fondant au chocolat","moelleux",
    "flan","sabayon","chantilly","caramel","praline","confiture",
    "sundae","cheesecake","pavlova","mi-cuit","mi cuit","souffle sucre",
    "palet breton","rochers coco","sables","sablés","mendiant","truffe",
    "nougat","calisson","brioche perdue","poire belle","pomme au four",
    "fraise","framboise","myrtille","citron meringue","tarte au chocolat",
    "cafe gourmand","douceur","pouding","tropézienne","tropezienne",
    "paris-brest","paris brest","religieuse","profiterole","blondie",
    "tarte aux fruits","tarte poire","tarte pomme","tarte fraise",
    "tarte framboise","entremets","bavarois sucre","semoule au lait",
    "mug cake","banana bread","carrot cake","layer cake","cupcake",
    "glace vanille","glace chocolat","vacherin","souffle au citron","brookie",
    "foret noire","pain d'epices","creme caramel","tarte aux noix"
  );
  const savoryTart = has("tarte salee","quiche","tarte aux legumes","tarte aux poireaux","tarte au fromage","tarte au thon","tarte fine aux legumes","tarte du jardin");
  const apero = has(
    "amuse-bouche","amuse bouche","amuse gueule","apero","aperitif","verrine",
    "guacamole","houmous","tapenade","samossa","samoussa","gougere","cake sale",
    "canape","canapé","chips","dip","tzatziki","rillette","sable sale",
    "crackers","bretzel","bouchee","bouchée","feuilleté apéritif","brochette apero","focaccia"
  );
  const entree = has(
    "soupe","veloute","velouté","salade","carpaccio","ceviche","tartare",
    "gravlax","terrine","gaspacho","bouillon","crudite","oeuf mayo","oeufs mayo",
    "asperge","poireau vinaigrette","entree","potage","minestrone","taboule",
    "taboulé","coleslaw","betterave","oeuf parfait","oeuf mollet","oeufs mollets"
  );
  const plat = has(
    "poulet","boeuf","veau","agneau","porc","canard","dinde","poisson",
    "saumon","cabillaud","lotte","thon","crevette","moule","saint-jacques",
    "st-jacques","coquille","pates","pâtes","riz","risotto","burger","pizza",
    "gratin","lasagne","parmentier","blanquette","pot-au-feu","curry","tajine",
    "chili","hachis","croque","omelette","wok","ramen","nouilles","gnocchi",
    "ravioli","filet","roti","rôti","mijote","daube","courge","puree","purée",
    "chou farci","galette de","couscous","paella","kefta","brochette","navarin",
    "carbonara","bolognaise","brandade","cassoulet","confit","magret","cote de",
    "entrecote","entrecôte","steak","fajitas","wrap","kebab","pita","quinoa",
    "polenta","ratatouille","poelee","poêlée","saute","sauté","nuggets de poulet",
    "cordon bleu","volaille","gigot","epaule","paupiette","boulette","tian",
    "calamars","encornet","merlu","bar","dorade","lieu","maquereau","sardine",
    "truite","langoustine","homard","crabe","palourde","choucroute","aligot",
    "raclette","tartiflette","fondue","piperade","garbure","pintade","lapin",
    "chevreuil","boudin","saucisse","merguez","chorizo","jambon","cotelette",
    "escalope","suquet","poutine","club sandwich","smash burger","gyoza","linguine",
    "tortiglioni","spaghetti","pintade","chapon","dinde","coquelet"
  );

  if (sweet && !savoryTart && !has("poulet sauce chocolat","mole")) return "Dessert";
  if (apero && !plat && !entree) return "Amuse-bouche";
  if (entree && !plat && !sweet) return "Entrée";
  if (plat) return "Plat";
  if (entree) return "Entrée";
  if (apero) return "Amuse-bouche";
  if (savoryTart) return "Plat";
  if (has("tarte")) return "Dessert";
  return "Plat";
}

export const CATEGORIES = ["Toutes", "Entrée", "Plat", "Dessert", "Amuse-bouche"];

export function sortRecipes(recipes) {
  return [...recipes].sort((a, b) => {
    const da = parseFrenchDate(a.date) || "";
    const db = parseFrenchDate(b.date) || "";
    if (da !== db) return db.localeCompare(da);
    return (a.title || "").localeCompare(b.title || "", "fr");
  });
}

const NAV_NOISE =
  /^(sport|séries|series|divertissement|accueil|direct|replay|programmes|m6\+?\s*actu|documentaires|cinéma|cinema|jeux|info|actualités|actualites|actu|télé-réalité|people|santé|sante|culture|mode|shopping|régions|regions|m6\+?|voir plus|partager|suivre|ustensiles?|ingr[ée]dients?)$/i;

function cleanIngredientLine(raw, title) {
  if (!raw) return "";
  if (/<img|\.svg\b|alt=|src=|https?:\/\/|data:image/i.test(raw)) return "";
  const t = cleanText(raw.replace(/<[^>]*>/g, " ")).replace(/[;\s]+$/, "");
  if (!t || t.length < 2 || t.length > 200) return "";
  if (NAV_NOISE.test(t)) return "";
  if (
    /^(lire aussi|publi[ée] le|les ingr[ée]dients|ingr[ée]dients|ustensiles?|temps de|pour\s+\d+\s+personnes|étape\s*\d+|pour\s+[^:]{3,60}:)$/i.test(
      t
    )
  )
    return "";
  if (title && normalizeText(t) === normalizeText(title)) return "";
  if (/tous en cuisine|actu\.m6\.fr|cyril lignac/i.test(t)) return "";
  return t;
}

function extractSectionList($, root, headingRegex, options = {}) {
  const { sanitize = (s) => cleanText(s), stopOnUstensiles = false, max = 120 } = options;
  const results = [];
  let heading = null;
  root.find("h2, h3").each((_, el) => {
    const t = cleanText($(el).text());
    if (headingRegex.test(t)) heading = $(el);
  });
  if (!heading) return results;

  let node = heading.next();
  while (node.length) {
    const tag = String((node[0]?.tagName || node[0]?.name || "")).toLowerCase();
    if (tag === "h2") break;
    if (node.closest("nav, header, footer, noscript, script, style").length) break;
    if (stopOnUstensiles && tag === "p" && /^ustensiles?$/i.test(cleanText($(node).text()))) break;

    if (tag === "ul" || tag === "ol") {
      node.find("li").each((_, li) => {
        const t = sanitize($(li).text());
        if (t) results.push(t);
      });
    } else if (tag === "p") {
      const t = sanitize($(node).text());
      if (t && t.length > 2 && t.length < 300 && !/^étape/i.test(t) && !/^lire aussi/i.test(t)) {
        if (/^[-•\d½¼⅓]/.test(t) || /\d+\s?(g|cl|ml|kg|cuil|tranche|botte|pincée|filet|branche|feuille|boîte)/i.test(t) || t.length < 120) {
          results.push(t);
        }
      }
    }
    node = node.next();
    if (results.length > max) break;
  }
  return [...new Set(results)];
}

function parseM6RecipePage(html, url, meta) {
  const $ = cheerio.load(html);
  const root = $(".the-content").first().length
    ? $(".the-content").first()
    : $("article").first().length
      ? $("article").first()
      : $.root();

  const title = cleanRecipeTitle(
    cleanText($("h1").first().text()) ||
      cleanText($('meta[property="og:title"]').attr("content")) ||
      meta?.title ||
      "Recette"
  );

  const image = abs($('meta[property="og:image"]').attr("content"), BASE) || meta?.image || null;
  const description = cleanText($('meta[name="description"]').attr("content")) || meta?.excerpt || "";
  const dateMatch = $("body").text().match(/Publié le\s*(\d{2}\/\d{2}\/\d{4})/);
  const date = meta?.date || (dateMatch ? parseFrenchDate(dateMatch[1]) : null);

  let ingredients = extractSectionList($, root, /ingr[ée]dients?/i, {
    sanitize: (s) => cleanIngredientLine(s, title),
    stopOnUstensiles: true,
  });
  if (ingredients.length === 0) {
    const candidates = [];
    root.find("li").each((_, li) => {
      if ($(li).closest("nav, header, footer, noscript, script, style").length) return;
      const t = cleanIngredientLine($(li).text(), title);
      if (t && /(\d|½|¼|cuil|g\b|cl\b|ml\b|kg\b|pincée|bouquet|tranche|filet)/i.test(t)) {
        candidates.push(t);
      }
    });
    if (candidates.length >= 3 && candidates.length <= 60) ingredients = [...new Set(candidates)];
  }

  let steps = [];
  root.find("h2, h3, h4, p, li").each((_, el) => {
    const tag = ((el.tagName || el.name || "") + "").toLowerCase();
    const t = cleanText($(el).text());
    if (!t) return;
    if (/^étape\s*\d+/i.test(t)) {
      if (tag === "h2" || tag === "h3" || tag === "h4") steps.push({ title: t, text: "" });
      else steps.push({ title: t, text: "" });
    } else if (steps.length > 0 && steps[steps.length - 1].text === "" && tag === "p") {
      if (t.length > 20 && !/^lire aussi/i.test(t) && !/^ingr[ée]dients/i.test(t)) {
        steps[steps.length - 1].text = t;
      }
    }
  });

  if (steps.length === 0) {
    const stepSection = extractSectionList($, root, /étapes?\s+de\s+préparation|préparation/i);
    if (stepSection.length > 0) {
      steps = stepSection.map((t, i) => ({ title: `Étape ${i + 1}`, text: t }));
    }
  }

  if (steps.length === 0) {
    let inSteps = false;
    root.find("h2, h3, p, ol li").each((_, el) => {
      const tag = ((el.tagName || el.name || "") + "").toLowerCase();
      const t = cleanText($(el).text());
      if ((tag === "h2" || tag === "h3") && /étape|préparation/i.test(t)) {
        inSteps = true;
        return;
      }
      if (inSteps && (tag === "h2" || tag === "h3")) {
        inSteps = false;
        return;
      }
      if (inSteps && t.length > 30 && !/^lire aussi/i.test(t)) {
        steps.push({ title: `Étape ${steps.length + 1}`, text: t });
      }
    });
  }

  steps = steps
    .map((s) => ({ title: s.title.trim(), text: (s.text || "").trim() }))
    .filter((s) => s.title || s.text);

  ingredients = [...new Set(ingredients)].map((t) => cleanIngredientLine(t, title)).filter(Boolean);

  return {
    url,
    slug: slugFromUrl(url),
    title,
    image,
    date,
    description,
    ingredients,
    steps,
    category: inferCategory({ title, url, slug: slugFromUrl(url), excerpt: description }),
    source: "m6",
    sourceLabel: "M6 / actu.m6.fr",
    sourceUrl: url,
  };
}

// Memoize the full catalog across requests/pages in the same server process.
// Static generation renders 750+ detail pages, so re-scraping per page is too slow.
let recipesCachePromise = null;
let recipesCacheTime = 0;
const CACHE_TTL_MS = 604800 * 1000;

async function computeAllRecipes() {
  const m6 = await scrapeM6Recipes().catch((e) => {
    console.error("M6 scrape failed:", e);
    return [];
  });
  const caz = await scrapeCuisineAzRecipes(m6).catch((e) => {
    console.error("CuisineAZ scrape failed:", e);
    return [];
  });

  // Final dedupe by slug across sources
  const bySlug = new Map();
  for (const r of [...m6, ...caz]) {
    if (!r?.slug) continue;
    const ex = bySlug.get(r.slug);
    if (!ex) {
      bySlug.set(r.slug, r);
      continue;
    }
    if ((!ex.ingredients || ex.ingredients.length < 3) && r.ingredients?.length) ex.ingredients = r.ingredients;
    if ((!ex.steps || ex.steps.length < 2) && r.steps?.length) ex.steps = r.steps;
    if (!ex.image && r.image) ex.image = r.image;
    if (!ex.date && r.date) ex.date = r.date;
    if (!ex.description && r.description) ex.description = r.description;
  }

  // Dedupe CuisineAZ against M6 only (never collapse two distinct M6 recipes)
  const out = [];
  const m6Seen = [];
  for (const r of bySlug.values()) {
    const d = parseFrenchDate(r.date) || r.date || null;
    if (r.source === "m6") {
      m6Seen.push({ ...r, _d: d });
      out.push(r);
      continue;
    }
    const dup = m6Seen.find((x) => x._d && d && Math.abs(diffDays(x._d, d)) <= 14 && isSameDish(x, r));
    if (dup) {
      // prefer M6, but if M6 has no ingredients/steps and CuisineAZ has them, enrich
      if ((!dup.ingredients || dup.ingredients.length < 3) && r.ingredients?.length) dup.ingredients = r.ingredients;
      if ((!dup.steps || dup.steps.length < 2) && r.steps?.length) dup.steps = r.steps;
      continue;
    }
    out.push(r);
  }

  return out.map((r) => ({
    ...r,
    date: parseFrenchDate(r.date) || r.date || null,
    category: r.category || inferCategory(r),
    source: r.source || (r.url?.includes("cuisineaz.com") ? "cuisineaz" : "m6"),
    sourceLabel: r.sourceLabel || (r.url?.includes("cuisineaz.com") ? "CuisineAZ" : "M6 / actu.m6.fr"),
  }));
}

export const getAllRecipes = cache(async function getAllRecipes() {
  if (!recipesCachePromise || Date.now() - recipesCacheTime > CACHE_TTL_MS) {
    recipesCacheTime = Date.now();
    recipesCachePromise = computeAllRecipes().catch((e) => {
      recipesCachePromise = null;
      recipesCacheTime = 0;
      throw e;
    });
  }
  return recipesCachePromise;
});

export const getRecipeBySlug = cache(async function getRecipeBySlug(slug) {
  const all = await getAllRecipes();
  const found = all.find((r) => r.slug === slug);
  if (!found) return null;

  // CuisineAZ recipes are already fully parsed in getAllRecipes
  if (found.source === "cuisineaz" && (found.ingredients?.length || found.steps?.length)) {
    return {
      ...found,
      sourceUrl: found.sourceUrl || found.url,
      sourceLabel: found.sourceLabel || "CuisineAZ",
    };
  }

  // M6 (or incomplete): fetch detail page
  const url = found.url || `${BASE}/recettes/${slug}`;
  const html = await fetchHtml(url);
  if (!html) {
    return {
      ...found,
      ingredients: found.ingredients || [],
      steps: found.steps || [],
      description: found.description || found.excerpt || "",
      sourceLabel: found.sourceLabel || (url.includes("cuisineaz.com") ? "CuisineAZ" : "M6 / actu.m6.fr"),
      sourceUrl: found.url || url,
    };
  }
  if (url.includes("cuisineaz.com")) {
    return { ...found, ...parseCuisineAzRecipePage(html, url, found) };
  }
  return { ...found, ...parseM6RecipePage(html, url, found) };
});

export async function getRecipeSlugs() {
  const all = await getAllRecipes();
  return all.map((r) => r.slug);
}
