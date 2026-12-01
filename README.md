# Surf Capbreton PWA

Application web progressive (PWA) affichant les prévisions de surf pour Capbreton, France.

## Fonctionnalités

- Prévisions surf sur 3 jours (vagues, vent, marées)
- Scoring intelligent des sessions de surf, pondéré selon les préférences de chacun
- Notifications push quotidiennes, seulement si une session de demain atteint les critères de l'abonné (types de session, vagues min, vent max, score min)
- Notifications avec une image de la session sur Android (score, créneau, vent, météo, courbe de marée)
- Courbe de marée par jour, flèche de vent, météo heure par heure et coefficient du jour
- Alerte tempête (mer totale ≥ 3 m, vent moyen ≥ 30 km/h ou rafales ≥ 60 km/h, et coefficient ≥ 90 le même jour, sur 3 jours ; si maree.info est illisible, coefficient inconnu : alerte sur la mer et le vent seuls)
- Bandeau d’avertissement quand les horaires de marée sont indisponibles (sessions estimées, alertes surf suspendues)
- Mode hors-ligne : la dernière prévision reçue reste affichée, avec sa date
- Installable sur mobile

## Stack technique

- **Framework:** Next.js 15 (App Router)
- **UI:** React 19 + Tailwind CSS
- **Langage:** TypeScript
- **Base de données:** Upstash Redis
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

# Upstash Redis (créer sur https://upstash.com)
UPSTASH_REDIS_REST_URL=<votre_url_upstash>
UPSTASH_REDIS_REST_TOKEN=<votre_token_upstash>

# Facultatif : domaine public de production, pour l'image des notifications
APP_URL=<https://votre-domaine>
```

### Générer les clés VAPID

```bash
npx web-push generate-vapid-keys
```

### Configurer Upstash Redis

1. Créer un compte sur [upstash.com](https://upstash.com)
2. Créer une nouvelle base de données Redis
3. Choisir la région `eu-west-1` (Europe)
4. Copier `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN`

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
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
   - `APP_URL` (facultatif) : domaine public de production, d'où Android télécharge l'image des
     notifications. Sans lui, le domaine de production fourni par Vercel est utilisé.
4. Déployer

### 3. Vérifier le cron job

Le cron job est configuré dans `vercel.json` pour s'exécuter à 13h UTC chaque jour.
Il envoie les notifications push aux utilisateurs abonnés.

`CRON_SECRET` est **obligatoire** : sans lui, `/api/cron` refuse toute requête (401).
Vercel ajoute lui-même l'en-tête `Authorization: Bearer <CRON_SECRET>` à ses appels de cron.

Chaque abonnement est stocké dans Redis avec les préférences de l'abonné, sans expiration.
L'appli renvoie l'abonnement à chaque ouverture et à chaque changement de préférences ;
le cron retire les abonnements que le service push déclare morts (404/410).

## Scripts

| Commande | Description |
|----------|-------------|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm start` | Lancer le build de production |
| `npm run lint` | Vérification du code |
| `npm test` | Tests unitaires (vitest) |

## APIs utilisées

- **Open-Meteo Marine API** - Données de houle (gratuit)
- **Open-Meteo Weather API** - Météo et vent (gratuit)
- **maree.info** - Horaires des marées (scraping)
- **Upstash Redis** - Stockage des subscriptions push (gratuit)

## Structure du projet

```
├── app/
│   ├── api/           # Routes API (forecast, subscribe, cron)
│   ├── settings/      # Page des préférences
│   ├── layout.tsx     # Layout racine
│   └── page.tsx       # Page d'accueil
├── components/        # Composants React
├── hooks/             # Hooks personnalisés
├── lib/               # Utilitaires (scoring, data-fetcher, redis, etc.)
├── public/
│   ├── icons/         # Icônes PWA
│   ├── manifest.json  # Manifest PWA
│   └── sw.js          # Service Worker
└── vercel.json        # Configuration Vercel (cron)
```

## Licence

Projet privé.
