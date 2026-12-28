"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

const CATEGORIES = ["Toutes", "Entrée", "Plat", "Dessert", "Amuse-bouche"];

function normalize(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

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
    <Link href={`/recette/${recipe.slug}`} className="card">
      <div className="card-media">
        {recipe.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={recipe.image} alt={recipe.title} loading="lazy" />
        ) : (
          <div className="card-placeholder">Tous en Cuisine</div>
        )}
        <span className="card-badge">{recipe.category || "Recette"}</span>
      </div>
      <div className="card-body">
        {date && <p className="card-date">{date}</p>}
        <h2 className="card-title">{recipe.title}</h2>
        {recipe.excerpt && <p className="card-excerpt">{recipe.excerpt}</p>}
        <span className="card-link">
          Voir la recette
          <svg
            width="16"
            height="16"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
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

  const counts = useMemo(() => {
    const c = { Toutes: recipes.length };
    for (const r of recipes) {
      const cat = r.category || "Plat";
      c[cat] = (c[cat] || 0) + 1;
    }
    return c;
  }, [recipes]);

  const filtered = useMemo(() => {
    const q = normalize(query).trim();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    return recipes.filter((r) => {
      if (category !== "Toutes" && (r.category || "Plat") !== category) return false;
      if (terms.length === 0) return true;
      const hay = normalize(`${r.title} ${r.excerpt || ""} ${r.category || ""}`);
      return terms.every((t) => hay.includes(t));
    });
  }, [recipes, query, category]);

  return (
    <>
      <section className="filters" aria-label="Filtres de recettes">
        <div className="filter-row">
          <div className="search-box">
            <label htmlFor="recipe-search" className="field-label">
              Rechercher une recette
            </label>
            <span style={{ top: "calc(50% + 10px)" }}>
              <svg
                width="19"
                height="19"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.8"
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
              className="search-input"
            />
          </div>
          <p className="result-count">
            <strong>{filtered.length}</strong> recette{filtered.length > 1 ? "s" : ""}
            {query || category !== "Toutes" ? " affichée" + (filtered.length > 1 ? "s" : "") : ""}
          </p>
        </div>

        <div>
          <p className="field-label" style={{ marginBottom: "10px" }}>
            Catégorie
          </p>
          <div className="pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`pill ${category === cat ? "active" : ""}`}
                aria-pressed={category === cat}
              >
                <span>{cat}</span>
                <span className="count">{counts[cat] || 0}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h2>Aucune recette trouvée</h2>
          <p>Essayez un autre mot-clé ou changez de catégorie.</p>
          <button
            type="button"
            className="btn-reset"
            onClick={() => {
              setQuery("");
              setCategory("Toutes");
            }}
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="recipe-grid">
          {filtered.map((r) => (
            <RecipeCard key={r.slug} recipe={r} />
          ))}
        </div>
      )}
    </>
  );
}
