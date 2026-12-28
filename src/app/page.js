import { getAllRecipes, sortRecipes } from "@/lib/recipes";
import RecipeBrowser from "@/components/RecipeBrowser";

// Revalidate the whole listing once per week (604800 seconds)
export const revalidate = 604800;

export default async function HomePage() {
  let recipes = [];
  let error = null;
  try {
    recipes = sortRecipes(await getAllRecipes());
  } catch (e) {
    console.error("Failed to load recipes:", e);
    error = "Impossible de charger les recettes pour le moment.";
  }

  return (
    <div className="wrap">
      <section className="hero">
        <p className="eyebrow">M6 &bull; Cyril Lignac</p>
        <h1>
          Toutes les recettes de <em>Tous en Cuisine</em>
        </h1>
        <p className="hero-lead">
          Retrouvez les entrées, plats, desserts et amuse-bouches préparés par Cyril
          Lignac dans l&apos;émission. Recherchez, filtrez et cuisinez en direct depuis
          chez vous.
        </p>
        <div className="hero-meta">
          <span>
            <i className="dot" />
            {recipes.length} recettes
          </span>
          <span>
            <i className="dot gold" />
            Mise à jour automatique chaque semaine
          </span>
        </div>
      </section>

      {error ? (
        <div className="alert">{error}</div>
      ) : (
        <RecipeBrowser recipes={recipes} />
      )}
    </div>
  );
}
