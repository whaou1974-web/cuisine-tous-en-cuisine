import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllRecipes, getRecipeBySlug, sortRecipes } from "@/lib/recipes";

export const revalidate = 604800;

export async function generateStaticParams() {
  try {
    const recipes = await getAllRecipes();
    return recipes.map((r) => ({ slug: r.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const recipe = await getRecipeBySlug(slug);
    if (!recipe) return { title: "Recette introuvable" };
    const title = recipe.title;
    const description =
      recipe.description ||
      `Ingrédients et étapes pour réaliser : ${recipe.title}. Recette Cyril Lignac, Tous en Cuisine.`;
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "article",
        images: recipe.image ? [{ url: recipe.image }] : [],
      },
    };
  } catch {
    return { title: "Recette" };
  }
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
      month: "long",
      year: "numeric",
    });
  return d;
}

function isSectionLabel(t) {
  return /^(pour\s|pour$)/i.test(t.trim());
}

export default async function RecipePage({ params }) {
  const { slug } = await params;
  let recipe = null;
  let siblings = [];
  try {
    [recipe, siblings] = await Promise.all([
      getRecipeBySlug(slug),
      getAllRecipes().then(sortRecipes).catch(() => []),
    ]);
  } catch (e) {
    console.error("Recipe load error:", e);
  }

  if (!recipe) notFound();

  const date = formatDate(recipe.date);
  const suggestions = siblings.filter((r) => r.slug !== recipe.slug).slice(0, 3);

  return (
    <div className="wrap">
      <Link href="/" className="breadcrumb">
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Toutes les recettes
      </Link>

      <div className="detail-layout">
        <div>
          <p className="detail-eyebrow">
            <span>{recipe.category || "Recette"}</span>
            <span className="sep">&bull;</span>
            <span>Tous en Cuisine</span>
            {date && (
              <>
                <span className="sep">&bull;</span>
                <span className="date">{date}</span>
              </>
            )}
          </p>
          <h1 className="detail-title">{recipe.title}</h1>
          {recipe.description && (
            <p className="detail-description">{recipe.description}</p>
          )}

          {recipe.image && (
            <div className="detail-image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={recipe.image} alt={recipe.title} />
            </div>
          )}

          {recipe.steps && recipe.steps.length > 0 ? (
            <section>
              <h2 className="section-title">Préparation</h2>
              <ol className="step-list">
                {recipe.steps.map((step, i) => (
                  <li key={i} className="step">
                    <span className="step-num">{i + 1}</span>
                    <div className="step-content">
                      {step.title && !/^étape\s*\d+$/i.test(step.title.trim()) && (
                        <h3>
                          {step.title.replace(/^Étape\s*\d+\s*[–—-]\s*/i, "")}
                        </h3>
                      )}
                      {step.text && <p>{step.text}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            <div className="fallback-box">
              <h2 className="section-title" style={{ marginTop: 0 }}>
                Préparation
              </h2>
              <p style={{ color: "var(--ink-soft)" }}>
                Les étapes détaillées de cette recette sont disponibles sur la source
                originale.
              </p>
              <a href={recipe.url} target="_blank" rel="noopener noreferrer">
                Voir la recette sur {recipe.source === "cuisineaz" ? "CuisineAZ" : "M6"}
                <svg
                  width="16"
                  height="16"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
              </a>
            </div>
          )}
        </div>

        <aside>
          <div className="ingredients-panel">
            <div className="ingredients-head">
              <h2>Ingrédients</h2>
              {recipe.ingredients && recipe.ingredients.length > 0 && (
                <span className="ingredients-count">
                  {recipe.ingredients.filter((i) => !isSectionLabel(i)).length} éléments
                </span>
              )}
            </div>

            {recipe.ingredients && recipe.ingredients.length > 0 ? (
              <ul className="ingredients-list">
                {recipe.ingredients.map((item, i) => (
                  <li
                    key={i}
                    className={isSectionLabel(item) ? "group-label" : undefined}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                Liste d&apos;ingrédients non disponible pour cette recette.
              </p>
            )}

            <div className="source-box">
              Source :{" "}
              <a href={recipe.url} target="_blank" rel="noopener noreferrer">
                {recipe.sourceLabel || (recipe.source === "cuisineaz" ? "CuisineAZ" : "M6 / actu.m6.fr")}
              </a>
            </div>
          </div>
        </aside>
      </div>

      {suggestions.length > 0 && (
        <section style={{ paddingBottom: "60px" }}>
          <h2 className="section-title" style={{ marginTop: 0 }}>
            D&apos;autres recettes
          </h2>
          <div className="recipe-grid" style={{ marginTop: "22px" }}>
            {suggestions.map((r) => (
              <Link key={r.slug} href={`/recette/${r.slug}`} className="card">
                <div className="card-media">
                  {r.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.image} alt={r.title} loading="lazy" />
                  ) : (
                    <div className="card-placeholder">Tous en Cuisine</div>
                  )}
                  <span className="card-badge">{r.category || "Recette"}</span>
                </div>
                <div className="card-body">
                  <h3 className="card-title">{r.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
