"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

function normalize(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function inferCategory(r) {
  const t = normalize(`${r.title || ""} ${r.slug || ""} ${r.excerpt || ""}`);
  const has = (...ws) => ws.some((w) => t.includes(normalize(w)));

  const sweet = has(
    "chocolat","gateau","biscuit","cookie","brownie","crumble","mousse",
    "tiramisu","creme brulee","glace","sorbet","clafoutis","financier",
    "madeleine","buche","galette des rois","pain perdu","pancake","beignet",
    "compote","riz au lait","ile flottante","eclair","macaron","meringue",
    "fraisier","charlotte","panna cotta","crepe sucree","gaufre","donut",
    "chouquette","tarte aux pommes","tarte aux poires","tarte aux fraises",
    "tarte au citron","tarte tatin","tarte fine","fondant au chocolat","moelleux",
    "flan","sabayon","chantilly","caramel","praline","confiture",
    "sundae","cheesecake","pavlova","tartelette sucree","fondant",
    "mi-cuit","mi cuit","souffle sucre","crepes","palet breton","palets bretons",
    "rochers coco","sables","sablés","mendiant","truffe","nougat","calisson",
    "brioche perdue","poire belle","pomme au four","fraise","framboise","myrtille",
    "citron meringue","tarte au chocolat","cafe gourmand","douceur","pouding",
    "tropézienne","tropezienne","paris-brest","paris brest","religieuse",
    "profiterole","choux","blondie","shortbread","crinkles","snickerdoodle",
    "tarte aux fruits","tarte poire","tarte pomme","tarte fraise","tarte framboise",
    "entremets","bavarois sucre","bavarois sucré","semoule au lait","petits pots de creme",
    "mug cake","banana bread","carrot cake","layer cake","cupcake","brownie"
  );
  const savoryTart = has("tarte salee","quiche","tarte aux legumes","tarte aux poireaux","tarte au fromage","tarte au thon","tarte fine aux legumes");
  const apero = has(
    "amuse-bouche","amuse bouche","apero","aperitif","verrine","guacamole",
    "houmous","tapenade","samossa","samoussa","feuillete","gougere","cake sale",
    "toast","canape","canapé","chips","dip","tzatziki","rillette","sable sale",
    "crackers","bretzel","nuggets apero","bouchee","bouchée"
  );
  const entree = has(
    "soupe","veloute","salade","carpaccio","ceviche","tartare","gravlax",
    "terrine","gaspacho","bouillon","crudite","oeuf mayo","oeufs mayo",
    "asperge","poireau vinaigrette","entree","velouté","potage","minestrone",
    "taboule","taboulé","coleslaw","salade de"
  );
  const plat = has(
    "poulet","boeuf","veau","agneau","porc","canard","dinde","poisson",
    "saumon","cabillaud","lotte","thon","crevette","moule","saint-jacques",
    "st-jacques","coquille","pates","riz","risotto","burger","pizza","gratin",
    "lasagne","parmentier","blanquette","pot-au-feu","curry","tajine","chili",
    "hachis","croque","omelette","wok","ramen","nouilles","gnocchi","ravioli",
    "filet","roti","mijote","daube","courge","puree","chou farci","galette de",
    "couscous","paella","kefta","brochette","navarin","carbonara","bolognaise",
    "brandade","cassoulet","confit","magret","cote de","entrecote","entrecôte",
    "steak","fajitas","wrap","kebab","pita","quinoa","polenta","ratatouille",
    "poelee","poêlée","saute","sauté","nuggets de poulet","cordon bleu","volaille",
    "gigot","epaule","paupiette","boulette","tian","calamars","encornet","lotte",
    "merlu","bar","dorade","lieu","maquereau","sardine","truite","langoustine",
    "homard","crabe","palourde","coque","blanquette","waterzooi","choucroute",
    "aligot","raclette","tartiflette","fondue","baeckeoffe","piperade","axoa",
    "garbure","pintade","lapin","chevreuil","sanglier","boudin","andouille",
    "saucisse","merguez","chorizo","jambon","cotelette","escalope","blanquette"
  );

  if (sweet && !savoryTart && !has("poulet sauce chocolat","mole","canard a l'orange sucre")) return "Dessert";
  if (apero && !plat && !entree) return "Apéritif";
  if (entree && !plat && !sweet) return "Entrée";
  if (plat) return "Plat";
  if (entree) return "Entrée";
  if (apero) return "Apéritif";
  if (savoryTart) return "Plat";
  if (has("tarte")) return "Dessert";
  return "Plat";
}

const CATEGORIES = ["Toutes", "Entrée", "Plat", "Dessert", "Apéritif"];

function formatDate(d) {
  if (!d) return null;
  const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const fr = d.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (fr) return d;
  const dt = new Date(d);
  if (!isNaN(dt.getTime()))
    return dt.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  return d;
}

function RecipeCard({ recipe }) {
  const date = formatDate(recipe.date);
  return (
    <Link
      href={`/recette/${recipe.slug}`}
      className="recipe-card group flex flex-col overflow-hidden rounded-xl border border-[#eadfce] bg-[#fffdf9]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#efe6d8]">
        {recipe.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={recipe.image}
            alt={recipe.title}
            loading="lazy"
            className="card-img h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center px-6 text-center font-display text-2xl text-[#c9bba8]">
            Tous en Cuisine
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex rounded-full bg-[#f6efe6] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a07a5a]">
            {recipe.category}
          </span>
          {date && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8947e]">
              {date}
            </p>
          )}
        </div>
        <h2 className="font-display text-xl leading-snug text-[#2c2418] transition-colors group-hover:text-[#c45d2c]">
          {recipe.title}
        </h2>
        {recipe.excerpt && (
          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#7a6a58]">
            {recipe.excerpt}
          </p>
        )}
        <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#c45d2c]">
          Voir la recette
          <svg
            className="h-4 w-4 transition-transform group-hover:translate-x-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </div>
    </Link>
  );
}

export default function RecipeBrowser({ recipes }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Toutes");

  const enriched = useMemo(
    () => recipes.map((r) => ({ ...r, category: inferCategory(r) })),
    [recipes]
  );

  const counts = useMemo(() => {
    const c = { Toutes: enriched.length, Entrée: 0, Plat: 0, Dessert: 0, "Apéritif": 0 };
    for (const r of enriched) c[r.category] = (c[r.category] || 0) + 1;
    return c;
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = normalize(query).trim();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    return enriched.filter((r) => {
      if (category !== "Toutes" && r.category !== category) return false;
      if (terms.length === 0) return true;
      const hay = normalize(`${r.title} ${r.excerpt || ""} ${r.category}`);
      return terms.every((t) => hay.includes(t));
    });
  }, [enriched, query, category]);

  return (
    <section>
      <div className="mb-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-md">
            <label
              htmlFor="recipe-search"
              className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-[#7a6a58]"
            >
              Rechercher une recette
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#a8947e]">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-4.35-4.35m1.1-5.4a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"
                  />
                </svg>
              </span>
              <input
                id="recipe-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ex : poulet, tarte, chocolat..."
                className="input-search w-full rounded-lg border border-[#dccfbe] bg-[#fffdf9] py-3 pl-11 pr-4 text-[15px] text-[#2c2418] placeholder:text-[#b5a898]"
              />
            </div>
          </div>
          <p className="text-sm text-[#8a7d6d]">
            {filtered.length} recette{filtered.length > 1 ? "s" : ""}
            {query || category !== "Toutes" ? " trouvée" + (filtered.length > 1 ? "s" : "") : ""}
          </p>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#7a6a58]">
            Catégorie
          </p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={[
                    "tag-pill inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm",
                    active
                      ? "border-[#c45d2c] bg-[#c45d2c] text-white"
                      : "border-[#dccfbe] bg-[#fffdf9] text-[#6e6255] hover:border-[#c9a98a] hover:text-[#2c2418]",
                  ].join(" ")}
                >
                  <span>{cat}</span>
                  <span className={active ? "text-white/80" : "text-[#a89a8a]"}>
                    {counts[cat] || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#eadfce] bg-[#fffdf9] px-6 py-14 text-center">
          <p className="font-display text-2xl text-[#6e6255]">
            Aucune recette trouvée
          </p>
          <p className="mt-2 text-sm text-[#8a7d6d]">
            Essayez un autre mot-clé ou changez de catégorie.
          </p>
          <button
            type="button"
            onClick={() => { setQuery(""); setCategory("Toutes"); }}
            className="mt-5 inline-flex rounded-lg border border-[#dccfbe] px-4 py-2 text-sm text-[#6e6255] hover:border-[#c45d2c] hover:text-[#c45d2c]"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <RecipeCard key={r.slug} recipe={r} />
          ))}
        </div>
      )}
    </section>
  );
}
