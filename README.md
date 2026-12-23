# SafeBox

Stockage de fichiers privé (Next.js + Supabase), déployable gratuitement sur Vercel.

## Mise en route

1. Créer un projet gratuit sur https://supabase.com.
2. Dans **SQL Editor**, exécuter `supabase/migrations/0001_init.sql`.
3. Dans **Authentication > URL Configuration**, ajouter l'URL du site (`http://localhost:3000` puis l'URL Vercel) dans *Site URL* et *Redirect URLs*.
4. Copier `.env.example` en `.env.local` et renseigner les 3 variables
   (Project Settings > API). `SUPABASE_SERVICE_ROLE_KEY` reste côté serveur.
5. `npm run dev` (ouvre automatiquement http://localhost:3000 dans le navigateur)

## Déploiement Vercel

Importer le dépôt GitHub dans Vercel, ajouter les 3 variables d'environnement, déployer.

## Limites de l'offre gratuite

Supabase : 1 Go de stockage, 50 Mo par fichier. Le coffre-fort et le journal d'activité sont encore des maquettes.
