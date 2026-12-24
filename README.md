# SafeBox

Stockage de fichiers privé (Next.js + Supabase), déployable gratuitement sur Vercel.

## Mise en route

1. Créer un projet gratuit sur https://supabase.com.
2. Dans **SQL Editor**, exécuter `supabase/migrations/0001_init.sql` puis `0002_admin.sql`.
3. Dans **Authentication > URL Configuration**, ajouter l'URL du site (`http://localhost:3000` puis l'URL Vercel) dans *Site URL* et *Redirect URLs*.
4. Copier `.env.example` en `.env.local` et renseigner les 3 variables
   (Project Settings > API). `SUPABASE_SERVICE_ROLE_KEY` reste côté serveur.
5. `npm run dev` (ouvre automatiquement http://localhost:3000 dans le navigateur)

## Déploiement Vercel

1. Importer le dépôt GitHub dans Vercel (autoriser le dépôt dans l'application GitHub de Vercel).
2. Ajouter les 3 variables d'environnement (Settings > Environment Variables).
3. Déployer. Ensuite, chaque `git push` sur `main` redéploie automatiquement en production.
4. Ajouter l'adresse Vercel dans Supabase (Authentication > URL Configuration).

## Comptes

- Une seule page de connexion (`/login`) : l'administrateur est envoyé vers `/admin`, les utilisateurs vers `/dashboard`.
- Créer ou promouvoir un administrateur : `ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/create-admin.mjs` (les identifiants ne sont jamais écrits dans le code).

## Limites de l'offre gratuite

Supabase : 1 Go de stockage, 50 Mo par fichier. Le coffre-fort et le journal d'activité sont encore des maquettes.
