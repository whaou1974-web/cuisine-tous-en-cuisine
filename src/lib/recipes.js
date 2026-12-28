import * as cheerio from "cheerio";
import { cache } from "react";

const BASE = "https://actu.m6.fr";
const LISTING = `${BASE}/emissions/tous-en-cuisine`;
const MAX_PAGES = 15;

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
      accept: "text/html,application/xhtml+xml",
    },
    next: { revalidate: 604800 },
  });
  if (!res.ok) return null;
  return res.text();
}

function abs(url) {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  if (url.startsWith("//")) return "https:" + url;
  return BASE + url;
}

function cleanText(s) {
  return (s || "")
    .replace(/\s+/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&laquo;|&raquo;/g, '"')
    .trim();
}

export function slugFromUrl(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    return parts[parts.length - 1] || parts[parts.length - 2];
  } catch {
    return url;
  }
}

export const getAllRecipes = cache(async function getAllRecipes() {
  const seen = new Set();
  const recipes = [];

  const pageNums = Array.from({ length: MAX_PAGES }, (_, i) => i + 1);
  const pages = await Promise.all(
    pageNums.map((n) =>
      fetchHtml(n === 1 ? LISTING : `${LISTING}/page/${n}`)
    )
  );

  for (const html of pages) {
    if (!html) continue;
    const $ = cheerio.load(html);

    // Each recipe is represented by links to the same article; grab anchors that go to /recettes/ or /divertissement/ containing tous-en-cuisine
    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") || "";
      if (!href.includes("actu.m6.fr/")) return;
      if (!/\/(recettes|divertissement)\//.test(href)) return;
      if (!href.includes("tous-en-cuisine")) return;
      if (href.includes("/page/")) return;
      const url = href.split("#")[0];
      if (seen.has(url)) return;

      const postCard = $(el).closest(".post_card").first();
      const card = postCard.length
        ? postCard
        : $(el).closest("article, li, .post, .card, div");
      // Prefer heading text inside the card (most reliable on M6)
      let title = cleanText(card.find("h2, h3, h4").first().text());
      if (title.length < 15) {
        // Fallback: anchor text, but ignore if it looks like markup/too short
        const t = cleanText($(el).text());
        if (t.length >= 15 && !t.startsWith("<")) title = t;
      }
      // Last fallback: img alt
      if (title.length < 15) {
        const alt = cleanText(card.find("img").first().attr("alt") || $(el).find("img").attr("alt") || "");
        if (alt.length >= 15) title = alt;
      }
      if (title.length < 15) return;

      seen.add(url);

      // image
      let image = null;
      const img = card.find("img").first();
      image =
        img.attr("data-src") ||
        img.attr("data-lazy-src") ||
        img.attr("src") ||
        null;
      if (image && (image.includes("data:image/svg") || image.startsWith("data:"))) {
        image = img.attr("data-lazy-src") || img.attr("data-src") || img.attr("data-original") || null;
      }
      image = abs(image);

      // date
      let date = null;
      const timeEl = card.find("time").first();
      if (timeEl.length) {
        date = timeEl.attr("datetime") || cleanText(timeEl.text()) || null;
      }
      if (!date) {
        const m = card.text().match(/Publié le\s*(\d{2}\/\d{2}\/\d{4})/);
        if (m) date = m[1];
      }

      // excerpt
      let excerpt = "";
      const p = card.find("p").first().text();
      if (p) excerpt = cleanText(p).slice(0, 220);

      recipes.push({
        url,
        slug: slugFromUrl(url),
        title,
        image,
        date,
        excerpt,
      });
    });
  }

  // Deduplicate by slug (some pages may be linked twice with slightly different text)
  const bySlug = new Map();
  for (const r of recipes) {
    const existing = bySlug.get(r.slug);
    if (!existing) {
      bySlug.set(r.slug, r);
    } else {
      // keep the one with better data
      if (!existing.image && r.image) existing.image = r.image;
      if (!existing.date && r.date) existing.date = r.date;
      if (!existing.excerpt && r.excerpt) existing.excerpt = r.excerpt;
      if (r.title.length > existing.title.length && r.title.length < 180)
        existing.title = r.title;
    }
  }

  return Array.from(bySlug.values()).map((r) => ({ ...r, category: inferCategory(r) }));
});

function parseFrenchDate(s) {
  // dd/mm/yyyy
  const m = (s || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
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

export function inferCategory(r) {
  const t = normalizeText(`${r.title || ""} ${r.slug || ""} ${r.excerpt || ""}`);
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
    "glace vanille","glace chocolat","vacherin","souffle au citron"
  );
  const savoryTart = has("tarte salee","quiche","tarte aux legumes","tarte aux poireaux","tarte au fromage","tarte au thon","tarte fine aux legumes","tarte du jardin");
  const apero = has(
    "amuse-bouche","amuse bouche","amuse gueule","apero","aperitif","verrine",
    "guacamole","houmous","tapenade","samossa","samoussa","gougere","cake sale",
    "canape","canapé","chips","dip","tzatziki","rillette","sable sale",
    "crackers","bretzel","bouchee","bouchée","feuilleté apéritif","brochette apero"
  );
  const entree = has(
    "soupe","veloute","velouté","salade","carpaccio","ceviche","tartare",
    "gravlax","terrine","gaspacho","bouillon","crudite","oeuf mayo","oeufs mayo",
    "asperge","poireau vinaigrette","entree","potage","minestrone","taboule",
    "taboulé","coleslaw","betterave","oeuf parfait","oeuf mollet"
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
    "escalope","suquet","poutine","club sandwich","smash burger","gyoza","gnocchi"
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
    return a.title.localeCompare(b.title, "fr");
  });
}


export const getRecipeBySlug = cache(async function getRecipeBySlug(slug) {
  const all = await getAllRecipes();
  const found = all.find((r) => r.slug === slug);
  const url = found?.url || `${BASE}/recettes/${slug}`;
  const html = await fetchHtml(url);
  if (!html) return found ? { ...found, ingredients: [], steps: [], sections: [] } : null;
  return parseRecipePage(html, url, found);
});

function elementTag(node) {
  const el = node && (node[0] || node);
  return String((el && (el.tagName || el.name)) || "").toLowerCase();
}

const NAV_NOISE =
  /^(sport|séries|series|divertissement|accueil|direct|replay|programmes|m6\+?\s*actu|documentaires|cinéma|cinema|jeux|info|actualités|actualites|actu|télé-réalité|people|santé|sante|culture|mode|shopping|régions|regions|m6\+?|voir plus|partager|suivre|ustensiles?|ingr[ée]dients?)$/i;

function cleanIngredientLine(raw, title) {
  if (!raw) return "";
  // M6 wraps nav icons in <noscript> tags which cheerio exposes as literal markup text
  if (/<img|\.svg\b|alt=|src=|https?:\/\/|data:image/i.test(raw)) return "";
  const t = cleanText(raw.replace(/<[^>]*>/g, " ")).replace(/[;\s]+$/, "");
  if (!t || t.length < 2 || t.length > 200) return "";
  if (NAV_NOISE.test(t)) return "";
  if (
    /^(lire aussi|publi[ée] le|les ingr[ée]dients|ingr[ée]dients|ustensiles?|temps de|pour\s+\d+\s+personnes|étape\s*\d+)/i.test(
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
  // Find heading containing the regex, then collect following li/p until next h2
  const results = [];
  let heading = null;
  root.find("h2, h3").each((_, el) => {
    const t = cleanText($(el).text());
    if (headingRegex.test(t)) heading = $(el);
  });
  if (!heading) return results;

  let node = heading.next();
  while (node.length) {
    const tag = elementTag(node);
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
      // sometimes ingredients are in <p> lines
      if (t && t.length > 2 && t.length < 300 && !/^étape/i.test(t) && !/^lire aussi/i.test(t)) {
        // Heuristic: ingredient-like lines often start with number/bullet or contain 'g ', 'cl ', 'cuil'
        if (/^[-•\d½¼⅓]/.test(t) || /\d+\s?(g|cl|ml|kg|cuil|tranche|botte|pincée|filet|branche|feuille|boîte)/i.test(t) || t.length < 120) {
          results.push(t);
        }
      }
    }
    node = node.next();
    if (results.length > max) break;
  }
  // dedupe while preserving order
  return [...new Set(results)];
}

function parseRecipePage(html, url, meta) {
  const $ = cheerio.load(html);
  const root = $(".the-content").first().length
    ? $(".the-content").first()
    : $("article").first().length
      ? $("article").first()
      : $.root();

  const title =
    cleanText($("h1").first().text()) ||
    cleanText($('meta[property="og:title"]').attr("content")) ||
    meta?.title ||
    "Recette";

  const image =
    abs($('meta[property="og:image"]').attr("content")) ||
    meta?.image ||
    null;

  const description =
    cleanText($('meta[name="description"]').attr("content")) ||
    meta?.excerpt ||
    "";

  const dateMatch = $("body").text().match(/Publié le\s*(\d{2}\/\d{2}\/\d{4})/);
  const date = meta?.date || (dateMatch ? dateMatch[1] : null);

  // Ingredients: try structured sections inside the article content only
  let ingredients = extractSectionList($, root, /ingr[ée]dients?/i, {
    sanitize: (s) => cleanIngredientLine(s, title),
    stopOnUstensiles: true,
  });
  // Fallback: grab article-only li elements that look like ingredients
  if (ingredients.length === 0) {
    const candidates = [];
    root.find("li").each((_, li) => {
      if ($(li).closest("nav, header, footer, noscript, script, style").length) return;
      const t = cleanIngredientLine($(li).text(), title);
      if (t && /(\d|½|¼|cuil|g\b|cl\b|ml\b|kg\b|pincée|bouquet|tranche|filet)/i.test(t)) {
        candidates.push(t);
      }
    });
    // keep only if reasonable amount
    if (candidates.length >= 3 && candidates.length <= 60) ingredients = [...new Set(candidates)];
  }

  // Steps
  let steps = [];
  // Look for "étape" headings / paragraphs inside the article content only
  root.find("h2, h3, h4, p, li").each((_, el) => {
    const tag = ((el.tagName || el.name || "") + "").toLowerCase();
    const t = cleanText($(el).text());
    if (!t) return;
    if (/^étape\s*\d+/i.test(t)) {
      // The step title; the next paragraph(s) may be the content
      if (tag === "h2" || tag === "h3" || tag === "h4") {
        steps.push({ title: t, text: "" });
      } else {
        steps.push({ title: t, text: "" });
      }
    } else if (steps.length > 0 && steps[steps.length - 1].text === "" && (tag === "p")) {
      // attach description to last step
      if (t.length > 20 && !/^lire aussi/i.test(t) && !/^ingr[ée]dients/i.test(t)) {
        steps[steps.length - 1].text = t;
      }
    } else if (steps.length > 0 && (tag === "p") && t.length > 30 && !/^lire aussi/i.test(t) && !/ingr[ée]dients/i.test(t)) {
      // Sometimes steps are just paragraphs in order after a step heading block
      // avoid duplicating
    }
  });

  // Fallback step extraction: get paragraphs after "étapes de préparation"
  if (steps.length === 0) {
    const stepSection = extractSectionList($, root, /étapes?\s+de\s+préparation|préparation/i);
    if (stepSection.length > 0) {
      steps = stepSection.map((t, i) => ({ title: `Étape ${i + 1}`, text: t }));
    }
  }

  // Another fallback: capture p tags between "étapes" heading and next h2
  if (steps.length === 0) {
    let inSteps = false;
    root.find("h2, h3, p, ol li").each((_, el) => {
      const tag = ((el.tagName || el.name || "") + "").toLowerCase();
      const t = cleanText($(el).text());
      if ((tag === "h2" || tag === "h3") && /étape|préparation/i.test(t)) { inSteps = true; return; }
      if (inSteps && (tag === "h2" || tag === "h3")) { inSteps = false; return; }
      if (inSteps && t.length > 30 && !/^lire aussi/i.test(t)) {
        steps.push({ title: `Étape ${steps.length + 1}`, text: t });
      }
    });
  }

  // Merge step title+text when title contains the text
  steps = steps
    .map((s) => ({ title: s.title.trim(), text: (s.text || "").trim() }))
    .filter((s) => s.title || s.text);

  // Final safety net: drop any stray markup / navigation / section labels
  ingredients = [...new Set(ingredients)]
    .map((t) => cleanIngredientLine(t, title))
    .filter(Boolean);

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
    source: "M6 / actu.m6.fr",
  };
}

export async function getRecipeSlugs() {
  const all = await getAllRecipes();
  return all.map((r) => r.slug);
}
