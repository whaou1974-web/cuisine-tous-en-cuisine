"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

function normalize(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function formatDate(d) {
  if (!d) return null;
  // ISO or dd/mm/yyyy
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
        {date && (
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8947e]">
            {date}
          </p>
        )}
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

  const filtered = useMemo(() => {
    const q = normalize(query).trim();
    if (!q) return recipes;
    const terms = q.split(/\s+/).filter(Boolean);
    return recipes.filter((r) => {
      const hay = normalize(`${r.title} ${r.excerpt || ""}`);
      return terms.every((t) => hay.includes(t));
    });
  }, [recipes, query]);

  return (
    <section>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
          {query ? " trouvée" + (filtered.length > 1 ? "s" : "") : ""}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#eadfce] bg-[#fffdf9] px-6 py-14 text-center">
          <p className="font-display text-2xl text-[#6e6255]">
            Aucune recette trouvée
          </p>
          <p className="mt-2 text-sm text-[#8a7d6d]">
            Essayez un autre mot-clé, par exemple &laquo;&nbsp;poulet&nbsp;&raquo; ou
            &laquo;&nbsp;tarte&nbsp;&raquo;.
          </p>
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
