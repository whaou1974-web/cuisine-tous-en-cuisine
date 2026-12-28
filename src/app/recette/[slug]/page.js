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
    <article>
      <div className="mx-auto max-w-6xl px-5 pt-8 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[#7a6a58] transition-colors hover:text-[#c45d2c]"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Toutes les recettes
        </Link>
      </div>

      <div className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#a07a5a]">
              <span>Tous en Cuisine</span>
              {date && <span className="text-[#c9bba8]">&bull;</span>}
              {date && <span className="text-[#8a7d6d]">{date}</span>}
            </p>
            <h1 className="font-display text-3xl leading-tight tracking-tight text-[#2c2418] sm:text-5xl sm:leading-[1.1]">
              {recipe.title}
            </h1>
            {recipe.description && (
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#6e6255]">
                {recipe.description}
              </p>
            )}

            {recipe.image && (
              <div className="mt-8 overflow-hidden rounded-2xl border border-[#eadfce] bg-[#efe6d8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={recipe.image}
                  alt={recipe.title}
                  className="h-auto w-full object-cover"
                  style={{ maxHeight: "560px" }}
                />
              </div>
            )}

            {recipe.steps && recipe.steps.length > 0 && (
              <section className="mt-10">
                <h2 className="font-display text-2xl text-[#2c2418] sm:text-3xl">
                  Préparation
                </h2>
                <div className="mt-6 space-y-6">
                  {recipe.steps.map((step, i) => (
                    <div key={i} className="flex gap-4 sm:gap-5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0e4d6] font-display text-base text-[#c45d2c]">
                        {i + 1}
                      </div>
                      <div className="pt-1">
                        {step.title && !/^étape\s*\d+$/i.test(step.title.trim()) && (
                          <p className="font-semibold text-[#3a3028]">
                            {step.title.replace(/^Étape\s*\d+\s*[–—-]\s*/i, "")}
                          </p>
                        )}
                        {step.text && (
                          <p className="mt-1 leading-relaxed text-[#5f5448]">
                            {step.text}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(!recipe.steps || recipe.steps.length === 0) && (
              <section className="mt-10 rounded-xl border border-[#eadfce] bg-[#fffdf9] p-6">
                <h2 className="font-display text-2xl text-[#2c2418]">Préparation</h2>
                <p className="mt-3 leading-relaxed text-[#6e6255]">
                  Les étapes détaillées de cette recette sont disponibles sur la source originale.
                </p>
                <a
                  href={recipe.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#c45d2c] underline decoration-[#c45d2c]/30 underline-offset-2 hover:decoration-[#c45d2c]"
                >
                  Voir la recette sur M6
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              </section>
            )}
          </div>

          <aside className="lg:col-span-5">
            <div className="sticky top-6 rounded-2xl border border-[#eadfce] bg-[#fffdf9] p-6 sm:p-7">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl text-[#2c2418]">Ingrédients</h2>
                {recipe.ingredients && recipe.ingredients.length > 0 && (
                  <span className="rounded-full bg-[#f6efe6] px-3 py-1 text-xs font-medium text-[#7a6a58]">
                    {recipe.ingredients.filter((i) => !isSectionLabel(i)).length} éléments
                  </span>
                )}
              </div>

              {recipe.ingredients && recipe.ingredients.length > 0 ? (
                <ul className="mt-6 space-y-3">
                  {recipe.ingredients.map((item, i) => {
                    if (isSectionLabel(item)) {
                      return (
                        <li
                          key={i}
                          className="pt-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#a07a5a] first:pt-0"
                        >
                          {item}
                        </li>
                      );
                    }
                    return (
                      <li key={i} className="flex items-start gap-3 text-[15px] leading-relaxed text-[#4a4036]">
                        <span className="mt-[0.6em] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#d4b89a]" />
                        <span>{item}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-[#7a6a58]">
                  Liste d&apos;ingrédients non disponible pour cette recette.
                </p>
              )}

              <div className="mt-8 border-t border-[#eadfce] pt-5">
                <p className="text-xs leading-relaxed text-[#8a7d6d]">
                  Source :{" "}
                  <a
                    href={recipe.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[#c45d2c]/30 underline-offset-2 hover:text-[#c45d2c]"
                  >
                    M6 / actu.m6.fr
                  </a>
                </p>
              </div>
            </div>
          </aside>
        </div>

        {suggestions.length > 0 && (
          <section className="mt-16 border-t border-[#e8ddd0] pt-10">
            <h2 className="font-display text-2xl text-[#2c2418] sm:text-3xl">
              D&apos;autres recettes
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {suggestions.map((r) => (
                <Link
                  key={r.slug}
                  href={`/recette/${r.slug}`}
                  className="recipe-card group flex flex-col overflow-hidden rounded-xl border border-[#eadfce] bg-[#fffdf9]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#efe6d8]">
                    {r.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={r.image}
                        alt={r.title}
                        loading="lazy"
                        className="card-img h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-display text-xl text-[#c9bba8]">
                        Tous en Cuisine
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="font-display text-lg leading-snug text-[#2c2418] group-hover:text-[#c45d2c]">
                      {r.title}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
