# Surf Capbreton PWA

Application web progressive (PWA) affichant les prévisions de surf pour Capbreton, France.

## Fonctionnalités

- Prévisions surf sur 3 jours (vagues, vent, marées)
- Scoring intelligent des sessions de surf
- Notifications push quotidiennes
- Mode hors-ligne
- Installable sur mobile

## Stack technique

- **Framework:** Next.js 14 (App Router)
- **UI:** React 18 + Tailwind CSS
- **Langage:** TypeScript
- **Base de données:** Vercel KV (Redis)
- **Notifications:** Web Push API

## Installation locale

```bash
# Cloner le repo
git clone <repo-url>
cd pwa_surf_conditions

# Installer les dépendances
npm install

# Configurer les variables d'environnement
cp .env.example .env.local
# Puis éditer .env.local avec vos valeurs

# Lancer en développement
npm run dev
```

## Configuration

### Variables d'environnement

Créer un fichier `.env.local` avec :

```env
# Clés VAPID pour notifications push
# Générer avec: npx web-push generate-vapid-keys
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<votre_clé_publique>
VAPID_PRIVATE_KEY=<votre_clé_privée>
VAPID_SUBJECT=mailto:votre@email.com

# Secret pour protéger le cron endpoint
CRON_SECRET=<chaîne_aléatoire_sécurisée>

# Vercel KV (auto-configuré par Vercel)
KV_URL=
KV_REST_API_URL=
KV_REST_API_TOKEN=
KV_REST_API_READ_ONLY_TOKEN=
```

### Générer les clés VAPID

```bash
npx web-push generate-vapid-keys
```

## Déploiement sur Vercel

### 1. Préparer le projet

```bash
# Vérifier que le build fonctionne
npm run build
```

### 2. Déployer

1. Connecter votre repo GitHub à [Vercel](https://vercel.com)
2. Importer le projet
3. Ajouter les variables d'environnement dans Settings > Environment Variables :
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT`
   - `CRON_SECRET`
4. Ajouter Vercel KV Storage (les variables KV seront auto-ajoutées)
5. Déployer

### 3. Vérifier le cron job

Le cron job est configuré dans `vercel.json` pour s'exécuter à 13h UTC chaque jour.
Il envoie les notifications push aux utilisateurs abonnés.

## Scripts

| Commande | Description |
|----------|-------------|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm start` | Lancer le build de production |
| `npm run lint` | Vérification du code |

## APIs utilisées

- **Open-Meteo Marine API** - Données de houle (gratuit)
- **Open-Meteo Weather API** - Météo et vent (gratuit)
- **maree.info** - Horaires des marées (scraping)

## Structure du projet

```
├── app/
│   ├── api/           # Routes API (forecast, subscribe, cron)
│   ├── settings/      # Page des préférences
│   ├── layout.tsx     # Layout racine
│   └── page.tsx       # Page d'accueil
├── components/        # Composants React
├── hooks/             # Hooks personnalisés
├── lib/               # Utilitaires (scoring, data-fetcher, etc.)
├── public/
│   ├── icons/         # Icônes PWA
│   ├── manifest.json  # Manifest PWA
│   └── sw.js          # Service Worker
└── vercel.json        # Configuration Vercel (cron)
```

## Licence

Projet privé.
