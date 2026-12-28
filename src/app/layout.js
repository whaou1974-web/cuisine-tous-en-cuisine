import "./globals.css";

export const metadata = {
  title: {
    default: "Tous en Cuisine — Les recettes de Cyril Lignac",
    template: "%s | Tous en Cuisine",
  },
  description:
    "Toutes les recettes de l'émission Tous en Cuisine avec Cyril Lignac : entrées, plats, desserts et amuse-bouches, mis à jour chaque semaine.",
  metadataBase: new URL("https://tous-en-cuisine.vercel.app"),
  openGraph: {
    title: "Tous en Cuisine — Les recettes de Cyril Lignac",
    description:
      "Toutes les recettes de l'émission Tous en Cuisine avec Cyril Lignac.",
    url: "https://tous-en-cuisine.vercel.app",
    siteName: "Tous en Cuisine",
    locale: "fr_FR",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <div className="bg-decor" aria-hidden="true" />
        <header className="site-header">
          <div className="wrap">
            <a href="/" className="brand">
              Tous en <span>Cuisine</span>
            </a>
            <p className="brand-sub">Les recettes de Cyril Lignac</p>
          </div>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <div className="wrap">
            <div>
              <p className="brand" style={{ fontSize: "1.4rem" }}>
                Tous en <span>Cuisine</span>
              </p>
              <p className="footer-note">
                Site non officiel regroupant les recettes de l&apos;émission «&nbsp;Tous
                en Cuisine&nbsp;» avec Cyril Lignac, diffusée sur M6. Recettes et images
                issues de{" "}
                <a
                  href="https://actu.m6.fr/emissions/tous-en-cuisine"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  actu.m6.fr
                </a>
                .
              </p>
            </div>
            <p className="footer-meta">Mis à jour automatiquement chaque semaine</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
