# Refonte visuelle de l'application et des notifications

Date : 2026-12-01
Maquette validée : `.superpowers/brainstorm/2316-1796128470/content/ocean-v3.html` (direction « Océan profond », version 3)

## Intention

L'application fonctionne, mais son apparence est générique : emojis comme icônes (rendu variable
selon le téléphone, étoiles toujours jaunes quel que soit le score), cartes vert/jaune/rouge, grille
de quatre mesures sans hiérarchie, notifications en texte brut séparé par des « | ».
L'utilisateur veut une **identité visuelle plus marquée** ; le besoin est d'abord esthétique.
La lisibilité doit au moins rester celle d'aujourd'hui.

L'utilisateur reçoit les notifications sur **Android**.

## Objectifs

1. Appliquer la direction « Océan profond » à l'écran d'accueil (maquette v3) :
   - fond sombre, dégradé turquoise → bleu nuit, cartes en verre dépoli, police Inter ;
   - **par jour** : en-tête (nom du jour, pastille « Aujourd'hui » / « Demain », **coefficient du
     jour** = le plus fort des pleines mers du jour, orangé à partir de 90), puis **courbe de marée
     du jour**, puis les sessions ;
   - **courbe de marée** : la mer (courbe + remplissage turquoise), basse mer et pleine mer annotées
     (« BM 07h50 », « PM 13h55 · coef 82 »), bandes verticales sur les créneaux de session **de la
     couleur du score**, zones sombres pour la nuit (avant le lever, après le coucher), graduation
     horaire ;
   - **carte détaillée** d'une session : jauge circulaire du score (couleur du score), type de
     marée avec flèche (↗ montante, ↘ descendante, marée haute), horaire ; quatre cases : houle
     (hauteur + énergie kW/m), période (+ commentaire), vent (flèche + vitesse + secteur), météo
     (icône + libellé) ; rangée météo heure par heure sur le créneau ;
   - **carte compacte** : type, horaire, mini flèche de vent + vitesse, icône météo, pastille de score ;
   - **flèche de vent** : indique où **va** le vent, sur une carte orientée nord en haut (plage à
     droite, océan à gauche). Rotation = direction météo (d'où vient le vent) + 180°. Vent d'est
     (offshore) → flèche vers la gauche ; d'ouest (onshore) → vers la droite ; de nord → vers le bas.
     Sa couleur suit le score du vent (même échelle que le score) ;
   - **couleurs de score**, partout (jauge, pastille, bande de courbe, flèche) : vert ≥ 7,
     jaune 5 à 6,9, rouge < 5 ; ce sont les seuils actuels de `ScoreStars`.
2. Remplacer tous les emojis de l'interface par des icônes SVG (soleil, éclaircies, couvert, pluie,
   orage, flèche de vent, houle, période, réglages, actualiser).
3. Notifications (niveau 2, pensé pour Android) :
   - texte refait : titre « Demain 08h25 · 8/10 — belle session », corps
     « 1,4 m · 11 s · ← offshore 8 km/h · ⛅ · coef 82 » (flèche texte selon le secteur) ;
   - **image** (`image` de l'API Notification) : une vignette de la session (score, horaire, courbe
     de marée avec le créneau, vent, météo) dans le style de l'application, affichée quand on déplie
     la notification ;
   - nouvelle icône d'application PNG (192, 512, version maskable) dans le style A, et **badge
     monochrome** PNG (silhouette blanche sur fond transparent, 96 px) ;
   - suppression de l'action « Fermer » (doublon du balayage) ;
   - alerte tempête : texte refait (modèle dans « Notifications ») ; voir « Appels du concepteur ».
4. Corriger au passage : `apple-touch-icon` pointe vers `/icons/icon-192.png`, qui n'existe pas.
5. Page Paramètres : mêmes couleurs, police, cartes et icônes, sans changer sa structure.

## Non-objectifs

- Pas de changement du calcul des scores, des sessions, des alertes ni des préférences.
- Pas de thème clair.
- Pas de nouvelle donnée météo (température, etc.) : uniquement ce qui est déjà récupéré.
- L'image de notification n'est pas faite pour iOS ni pour les ordinateurs (ils l'ignorent ; le
  texte suffit).

## Anti-objectifs (échec même si « ça marche »)

- L'écran devient moins lisible qu'aujourd'hui en un coup d'œil (score et horaire doivent rester
  ce qu'on voit en premier).
- Une prévision gardée hors ligne avant la refonte fait planter l'écran.
- La notification n'arrive plus, ou arrive sans texte, parce que l'image n'a pas pu être générée.
- Le zoom est de nouveau bloqué (cf. `viewport` actuel).

## Contraintes

- Next.js 15 (App Router), React 19, Tailwind 3, TypeScript ; tests Vitest.
- Les heures se lisent **à l'heure de Paris** (`lib/dates`, `TIMEZONE`), le serveur tourne en UTC.
- Prévisions hors ligne (`lib/forecast-cache`) : les champs nouveaux sont **optionnels** côté
  client ; un élément dont la donnée manque est masqué (même principe que `waveEnergy`).
- Marées de secours (`tidesSource === 'fallback'`) : heures fictives et coefficient inconnu.
  La courbe et le coefficient ne doivent pas faire croire à des données réelles.
- L'image de notification est téléchargée par Android au moment de l'affichage : son URL doit être
  publique (sans secret), rapide, et l'absence d'image ne doit pas bloquer la notification.
- Zoom autorisé (accessibilité), contraste suffisant du texte sur fond sombre.

## Approches considérées

**Écran**
1. **SVG faits main dans des composants React (retenue).** Courbe de marée calculée à partir des
   événements de marée, icônes météo et flèche en petits composants. Aucune dépendance, rendu
   fidèle à la maquette (icônes en couleur, bandes de la couleur du score).
2. Bibliothèques (Recharts + Lucide). Démarrage plus rapide, mais Recharts est lourd pour une seule
   courbe et difficile à styler ainsi ; Lucide est monochrome. Écartée.

L'utilisateur n'a pas tranché explicitement ; la 1 est l'appel du concepteur, annoncé sans objection.

**Notifications**
1. Niveau 1 : texte + icônes PNG + badge. Suffisant sur iPhone.
2. **Niveau 2 (retenu)** : niveau 1 + image générée par `next/og` (`ImageResponse`, inclus dans Next,
   sans dépendance). Retenu parce que l'utilisateur est sur Android.

## Décisions de conception

### Données à ajouter à `/api/forecast`

Tout existe déjà côté serveur (`getAllForecastData`), il faut le transmettre :

- **Par jour** (`DayScores`, champs optionnels) :
  - `tides` : événements de marée utiles à la courbe du jour (heure ISO, hauteur, type, coefficient
    éventuel), **y compris le dernier avant minuit et le premier après** pour tracer les bords ;
  - `maxCoef` : coefficient le plus fort du jour (`null` si inconnu, c.-à-d. marées de secours) ;
  - `sunrise`, `sunset` (ISO).
- **Par session** (`SessionScore`, champs optionnels) :
  - `windDirection` (degrés, d'où vient le vent, moyenne déjà calculée dans `getSessionAverages`) ;
  - `windScore` (0–10, pour la couleur de la flèche) ;
  - `weatherHourly` : `{ hour: string; condition: string }[]` sur les heures du créneau ;
  - `weatherCondition` : condition dominante du créneau (`sunny`, `partly_cloudy`, `cloudy`,
    `rainy`, `stormy`) pour l'icône principale — aujourd'hui seul le libellé (`sunComment`) est
    envoyé, et l'icône est devinée par recherche de texte.

### Courbe de marée

- Interpolation en cosinus entre deux événements successifs (forme classique de la marée).
- Fenêtre horaire affichée : du lever du soleil − 1 h au coucher + 1 h, arrondis à l'heure.
- Marées de secours : courbe en pointillés, sans heures BM/PM ni coefficient (le bandeau
  d'avertissement existant reste).

### Bords de la courbe

`parseTides` ne lit que les jours demandés : la marée de la veille (pour aujourd'hui) et celle du
lendemain du dernier jour manquent souvent aux bords de la fenêtre. Au-delà du premier ou du
dernier événement connu, la courbe est **prolongée en pointillés** par symétrie (demi-période type
de 6 h 12), sans annotation. Pas de lecture de marée supplémentaire : le calcul des sessions et de
l'alerte tempête ne change pas.

### Score affiché

Le score garde **sa décimale** comme aujourd'hui (« 7,4 », virgule française), dans la jauge, les
pastilles, les bandes et la notification. Les couleurs s'appliquent au score brut. Ainsi l'affiché,
la couleur et le seuil d'alerte (`minScore`) portent tous sur la même valeur.

### Cartes

- Par jour, la session au meilleur score est affichée **détaillée** ; les autres **compactes**.
  Un appui sur une carte compacte la déplie (et inversement).
- Case houle : la sous-ligne montre l'énergie (« houle · 10 kW/m ») ; quand `waveComment` explique un
  score plafonné ou pénalisé (« Trop petit », « Trop gros », « Trop petit pour la marée haute »…),
  elle montre **ce commentaire**, en rouge. Même règle en sous-ligne de la carte compacte.

### Notifications

- `NotificationPayload` gagne `image?: string` ; `sw.js` le passe à `showNotification`.
- Route `GET /api/notification-image?…` : paramètres = données de la session (score, horaires,
  type, houle, période, vent, direction, météo, coefficient, date). Pas de lecture de base, pas de
  secret ; réponse PNG en 2:1 (ex. 720 × 360) avec `Cache-Control` public longue durée (l'URL
  change avec les données).
- URL absolue de l'image : **domaine de production**, lu dans une variable `APP_URL` si elle est
  posée, sinon `VERCEL_PROJECT_PRODUCTION_URL`. Jamais `VERCEL_URL` : les adresses propres à chaque
  déploiement sont protégées par Vercel et Android recevrait un 401 en silence. Sans aucune des
  deux variables, la notification part sans image.
- La production n'est pas joignable depuis le poste de développement (proxy d'entreprise) :
  l'image se vérifie en local (route ouverte dans Chrome) puis sur le téléphone après mise en prod.
- Alerte tempête, nouveau texte (l'API web ne permet pas de couleur) : titre
  « ⚠️ Alerte tempête · jeudi 3 déc. », corps « Mer 5,2 m · vent 45 km/h, rafales 70 · coef 94 »
  (« coef inconnu » sur marées de secours). `requireInteraction` conservé.
- `CACHE_NAME` du service worker incrémenté (nouvelles icônes).

## Appels du concepteur (à contester si besoin)

- Le bandeau « Meilleure session demain » de l'en-tête est **conservé**, restylé en une ligne fine
  (utile le soir, quand la section « Aujourd'hui » occupe le haut de l'écran).
- L'alerte tempête n'a **pas d'image** dans ce lot : texte refait seulement. L'image pourra suivre.
- Score affiché **avec sa décimale** (la maquette montrait des entiers).
- Commentaire de houle affiché **à la place de l'énergie** quand il explique un score plafonné.
- Bords de la courbe **prolongés en pointillés** plutôt que coupés.
- Image de notification servie depuis le **domaine de production** (`APP_URL` ou
  `VERCEL_PROJECT_PRODUCTION_URL`).
- Police Inter chargée par `next/font` (auto-hébergée au build, pas d'appel à Google au runtime).
- Icônes PNG générées une fois à partir des SVG et versionnées dans `public/icons/`.

## Laissé au constructeur

- Découpage précis des composants, noms, organisation des fichiers.
- Valeurs exactes de flou, ombres, espacements, tant que le rendu reste celui de la maquette.
- Construction des fonctions pures (interpolation de marée, rotation de flèche, condition
  dominante, URL d'image) et leurs tests Vitest.
- Façon de générer les PNG d'icônes (Chrome headless avec profil jetable, ou `next/og` en script).
