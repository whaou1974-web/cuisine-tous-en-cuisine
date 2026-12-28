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
    <div className="mx-auto max-w-6xl px-5 pb-10 sm:px-8">
      <section className="py-12 sm:py-16">
        <p className="fade-up mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#c45d2c]">
          <span className="inline-block h-px w-6 bg-[#c45d2c]" />
          M6 &bull; Cyril Lignac
        </p>
        <h1 className="fade-up font-display text-4xl leading-[1.1] tracking-tight text-[#2c2418] sm:text-6xl" style={{ animationDelay: "60ms" }}>
          Toutes les recettes de{" "}
          <span className="text-[#c45d2c]">Tous en Cuisine</span>
        </h1>
        <p className="fade-up mt-5 max-w-2xl text-base leading-relaxed text-[#6e6255] sm:text-lg" style={{ animationDelay: "120ms" }}>
          Retrouvez les plats et desserts préparés par Cyril Lignac dans
          l&apos;émission. Recherchez une recette, explorez les ingrédients et
          cuisinez en direct depuis chez vous.
        </p>
        <div className="fade-up mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#8a7d6d]" style={{ animationDelay: "180ms" }}>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#8a9a6a]" />
            {recipes.length} recettes
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#d4a86a]" />
            Mise à jour automatique chaque semaine
          </span>
        </div>
      </section>

      {error ? (
        <div className="rounded-lg border border-[#e8c9b8] bg-[#fff8f5] p-6 text-[#8a4a32]">
          {error}
        </div>
      ) : (
        <RecipeBrowser recipes={recipes} />
      )}
    </div>
  );
}
