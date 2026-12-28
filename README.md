# Tous en Cuisine — Recettes Cyril Lignac

Site Next.js qui regroupe les recettes de l'émission **Tous en Cuisine** (Cyril Lignac, M6), avec mise à jour automatique hebdomadaire.

## Fonctionnalités

- Liste des recettes "Tous en Cuisine" (scrapées depuis actu.m6.fr)
- Recherche par nom de recette
- Page détail : image, ingrédients, étapes, lien source
- Mise à jour automatique 1 fois par semaine (ISR + cron Vercel)

## Lancer en local

```bash
npm install
npm run dev
```

Ouvrir http://localhost:3000.

## Déploiement sur Vercel (domaine `cuisine.vercel.app`)

1. Pousser ce dossier dans un repo Git (GitHub/GitLab/Bitbucket).
2. Importer le projet sur [vercel.com/new](https://vercel.com/new).
3. Dans les réglages du projet Vercel, définir le nom de domaine/projet sur `cuisine` pour obtenir `cuisine.vercel.app` (si disponible).
4. Déployer.

### Mise à jour automatique hebdomadaire

- Les pages utilisent `export const revalidate = 604800` (7 jours).
- `vercel.json` déclare un cron Vercel :
  - `GET /api/revalidate` chaque lundi à 06:00 UTC (`0 6 * * 1`).
- Pour sécuriser l'endpoint (optionnel), ajouter la variable d'environnement `REVALIDATE_SECRET` dans Vercel, puis configurer le cron pour l'appeler avec le secret (ou appeler manuellement : `/api/revalidate?secret=...`).

> Note : les crons Vercel nécessitent un plan qui les supporte (Hobby/Pro selon configuration Vercel actuelle). L'ISR (revalidate) fonctionne même sans cron dès qu'une requête arrive après expiration.

## Source des données

Les recettes sont récupérées depuis les pages publiques de M6 :
- https://actu.m6.fr/emissions/tous-en-cuisine

Ce projet n'est pas affilié à M6 ni à Cyril Lignac.
