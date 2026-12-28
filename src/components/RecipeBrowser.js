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

function toIsoDate(d) {
  if (!d) return null;
  const iso = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const fr = String(d).match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (fr) return `${fr[3]}-${fr[2]}-${fr[1]}`;
  const dt = new Date(d);
  if (!isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  return null;
}

function formatDate(d) {
  const iso = toIsoDate(d);
  if (!iso) return null;
  const [y, m, day] = iso.split("-");
  return `${day}/${m}/${y}`;
}

function longDate(d) {
  const iso = toIsoDate(d);
  if (!iso) return "";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function monthLabel(ym) {
  const label = new Date(`${ym}-01T12:00:00`).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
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
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");

  const months = useMemo(() => {
    const set = new Set();
    for (const r of recipes) {
      const iso = toIsoDate(r.date);
      if (iso) set.add(iso.slice(0, 7));
    }
    return [...set].sort().reverse();
  }, [recipes]);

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
      const iso = toIsoDate(r.date);
      if (category !== "Toutes" && (r.category || "Plat") !== category) return false;
      if (date && iso !== date) return false;
      if (!date && month && (!iso || !iso.startsWith(month))) return false;
      if (terms.length === 0) return true;
      const ym = iso ? iso.slice(0, 7) : "";
      const hay = normalize(
        `${r.title} ${r.excerpt || ""} ${r.category || ""} ${formatDate(r.date) || ""} ${longDate(r.date)} ${ym ? monthLabel(ym) : ""}`
      );
      return terms.every((t) => hay.includes(t));
    });
  }, [recipes, query, category, date, month]);

  const hasFilters = Boolean(query || category !== "Toutes" || date || month);

  return (
    <>
      <section className="filters" aria-label="Filtres de recettes">
        <div className="filter-row">
          <div className="search-box">
            <label htmlFor="recipe-search" className="field-label">
              Rechercher une recette
            </label>
            <span className="search-icon">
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
              placeholder="Ex : poulet, chocolat, 25/12/2026..."
              className="search-input"
            />
          </div>

          <div className="date-controls">
            <div className="date-field">
              <label htmlFor="recipe-date" className="field-label">
                Date précise
              </label>
              <input
                id="recipe-date"
                type="date"
                min={months.length ? `${months[months.length - 1]}-01` : undefined}
                max={months.length ? `${months[0]}-31` : undefined}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (e.target.value) setMonth("");
                }}
                className="date-input"
              />
            </div>

            <div className="date-field">
              <label htmlFor="recipe-month" className="field-label">
                Mois
              </label>
              <select
                id="recipe-month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  if (e.target.value) setDate("");
                }}
                className="date-input month-select"
              >
                <option value="">Tous les mois</option>
                {months.map((ym) => (
                  <option key={ym} value={ym}>
                    {monthLabel(ym)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="result-info">
            <p className="result-count">
              <strong>{filtered.length}</strong> recette{filtered.length > 1 ? "s" : ""}
              {hasFilters ? " affichée" + (filtered.length > 1 ? "s" : "") : ""}
            </p>
            <p className="sort-hint">Plus récentes d&apos;abord</p>
          </div>
        </div>

        {(date || month) && (
          <div className="active-date">
            <span>
              {date ? `Date : ${formatDate(date)}` : `Mois : ${monthLabel(month)}`}
            </span>
            <button
              type="button"
              className="date-clear"
              onClick={() => {
                setDate("");
                setMonth("");
              }}
              aria-label="Effacer le filtre de date"
            >
              &times;
            </button>
          </div>
        )}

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
          <p>Essayez un autre mot-clé, une autre date ou changez de catégorie.</p>
          <button
            type="button"
            className="btn-reset"
            onClick={() => {
              setQuery("");
              setCategory("Toutes");
              setDate("");
              setMonth("");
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
