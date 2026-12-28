import "./globals.css";

export const metadata = {
  title: {
    default: "Tous en Cuisine — Les recettes de Cyril Lignac",
    template: "%s | Tous en Cuisine",
  },
  description:
    "Toutes les recettes de l'émission Tous en Cuisine avec Cyril Lignac. Ingrédients, étapes, et idées pour cuisiner chaque jour.",
  metadataBase: new URL("https://cuisine.vercel.app"),
  openGraph: {
    title: "Tous en Cuisine — Les recettes de Cyril Lignac",
    description:
      "Toutes les recettes de l'émission Tous en Cuisine avec Cyril Lignac.",
    url: "https://cuisine.vercel.app",
    siteName: "Tous en Cuisine",
    locale: "fr_FR",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-[#faf7f2] text-[#2c2418] antialiased">
        <div className="site-bg" aria-hidden="true" />
        <header className="relative border-b border-[#e8ddd0] bg-[#faf7f2]/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
            <a href="/" className="group flex items-baseline gap-3">
              <span className="font-display text-3xl tracking-tight text-[#2c2418] sm:text-4xl">
                Tous en <span className="text-[#c45d2c]">Cuisine</span>
              </span>
            </a>
            <p className="hidden text-sm tracking-wide text-[#7a6a58] sm:block">
              Les recettes de Cyril Lignac
            </p>
          </div>
        </header>
        <main className="relative">{children}</main>
        <footer className="relative mt-16 border-t border-[#e8ddd0] bg-[#f3ede4]">
          <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-display text-2xl text-[#2c2418]">
                  Tous en <span className="text-[#c45d2c]">Cuisine</span>
                </p>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#7a6a58]">
                  Site non officiel regroupant les recettes de l&apos;émission
                  &laquo;&nbsp;Tous en Cuisine&nbsp;&raquo; avec Cyril Lignac, diffusée sur M6.
                  Les recettes et images proviennent de{" "}
                  <a
                    href="https://actu.m6.fr/emissions/tous-en-cuisine"
                    className="underline decoration-[#c45d2c]/40 underline-offset-2 hover:text-[#c45d2c]"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    actu.m6.fr
                  </a>
                  .
                </p>
              </div>
              <p className="text-xs text-[#9a8c7c]">
                Mis à jour automatiquement chaque semaine.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
