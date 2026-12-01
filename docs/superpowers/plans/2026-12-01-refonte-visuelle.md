# Refonte visuelle (direction Océan profond) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Appliquer la direction « Océan profond » à l'écran d'accueil, à la page Paramètres et aux notifications (texte, icônes PNG, badge, image Android), sans changer le calcul des scores.

**Architecture:** Le serveur ajoute aux réponses des données déjà calculées (marées du jour, lever/coucher, coefficient, direction et score du vent, météo horaire du créneau). Des fonctions pures (`lib/ui/*`) transforment ces données en géométrie et en libellés ; des composants React SVG faits main les dessinent, et la route d'image de notification (`next/og`) réutilise la même géométrie.

**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind 3, TypeScript, Vitest, `next/og` (`ImageResponse`, inclus dans Next), Web Push.

**Spec:** `docs/superpowers/specs/2026-12-01-refonte-visuelle-design.md` — maquette de référence : `.superpowers/brainstorm/2316-1796128470/content/ocean-v3.html` (locale, non versionnée).

## Global Constraints

- Aucune nouvelle dépendance npm. Inter est un fichier `woff2` versionné, chargé par `next/font/local`.
- Heures de Paris : les heures d'Open-Meteo et de maree.info sont des heures « murales » sans fuseau, lues par `new Date('…T09:52')` (cf. `lib/data-fetcher.ts:12-17`). Tout ce qui part vers le client ou l'image est exprimé en **minutes depuis minuit du jour concerné** (heure murale), jamais en ISO avec fuseau.
- Tous les nouveaux champs de `DayScores` et `SessionScore` sont **optionnels** : une prévision gardée hors ligne avant la refonte ne les a pas, l'élément concerné est alors masqué, sans erreur.
- Couleurs de score, partout : `good` si score ≥ 7 (`#4ade80`), `mid` si ≥ 5 (`#facc15`), `bad` sinon (`#f87171`), appliquées au score brut.
- Score affiché avec sa décimale, virgule française : `8` → « 8 », `7.4` → « 7,4 ».
- Coefficient du jour = le plus fort des pleines mers du jour ; orangé (`#fdba74` sur `rgba(251,146,60,.18)`) à partir de 90 ; masqué s'il est inconnu.
- Flèche de vent : rotation = direction d'où vient le vent + 180°, nord en haut (vent d'est → flèche vers la gauche).
- Marées de secours (`tidesSource === 'fallback'`) : courbe entièrement en pointillés, sans annotation BM/PM ni coefficient.
- Zoom non bloqué (`viewport` actuel conservé).
- Ne jamais lancer Edge. Pour générer des PNG ou contrôler un rendu : Chrome headless (`C:\Program Files\Google\Chrome\Application\chrome.exe`) avec un `--user-data-dir` jetable dans le dossier temporaire.
- Serveur local : `node node_modules/next/dist/bin/next start -p 3123` (pas `npx`). La production n'est pas joignable depuis le poste.
- Travailler sur la branche `refonte-visuelle` ; un push sur `main` = mise en production, à faire seulement sur accord de l'utilisateur.

## Review Focus

1. **Prévision hors ligne d'avant la refonte** (sans `tides`, `sunriseMin`, `windDirection`…) : l'écran s'affiche, sans courbe, flèche ni météo horaire. → Tâche 3 (`tideChartGeometry` renvoie `null`) et Tâche 5 (contrôle manuel avec une prévision ancienne injectée dans `localStorage`).
2. **Marées de secours** : aucune heure BM/PM ni coefficient affiché, courbe en pointillés. → Tâches 1 et 3.
3. **Jour sans lever/coucher connu** (`sunTimes` absent) : fenêtre par défaut 6 h – 22 h, pas de zone de nuit. → Tâche 3.
4. **Image de notification injoignable ou paramètres invalides** : la notification part quand même, sans image ; la route répond 400 sans planter. → Tâches 6 et 7.
5. **Angles de vent aux bornes** (0°, 359°, 360°, négatifs) : flèche et caractère corrects. → Tâche 2.

---

## File Structure

| Fichier | Rôle |
|---|---|
| `lib/scoring.ts` (modif.) | `windSector()` extrait ; `SessionScore` gagne `windDirection`, `windScore`, `weatherCondition`, `weatherHourly` |
| `lib/day-details.ts` (nouveau) | `DayTide`, `minutesOfDay`, `buildDayTides`, `maxCoefOf`, `attachDayDetails` |
| `lib/dates.ts` (modif.) | `formatDateShortFr` (« jeudi 3 déc. ») |
| `lib/ui/format.ts` (nouveau) | `scoreTone`, `formatScore`, `formatMinutes`, `bestSessionIndex`, `waveSubline` |
| `lib/ui/wind.ts` (nouveau) | `windArrowRotation`, `windArrowChar` |
| `lib/ui/tide-curve.ts` (nouveau) | `tideWindow`, `tideHeightAt`, `tideChartGeometry` |
| `lib/notification-image.ts` (nouveau) | paramètres d'URL de l'image : `buildNotificationImageUrl`, `parseNotificationImageParams`, `notificationImageBaseUrl` |
| `lib/notifications.ts` (modif.) | textes refaits, `image`, nouvelles icônes |
| `app/api/forecast/route.ts`, `app/api/cron/route.ts` (modif.) | branchent `attachDayDetails` et les nouvelles signatures |
| `app/api/notification-image/route.tsx` (nouveau) | PNG 720 × 360 via `ImageResponse` |
| `components/icons.tsx` (nouveau) | `WeatherIcon`, `WindArrow`, `WaveIcon`, `PeriodIcon`, `GearIcon`, `RefreshIcon`, `BackIcon` |
| `components/ScoreRing.tsx`, `components/ScorePill.tsx`, `components/TideChart.tsx` (nouveaux) | éléments visuels |
| `components/SessionCard.tsx`, `components/DaySection.tsx` (réécrits) ; `components/ScoreStars.tsx` (supprimé) | cartes |
| `app/layout.tsx`, `app/globals.css`, `tailwind.config.js`, `app/page.tsx`, `app/settings/page.tsx` (modif.) | thème |
| `app/fonts/InterVariable.woff2` (nouveau) | police |
| `public/icons/*.svg|png`, `scripts/generate-icons.mjs`, `public/manifest.json`, `public/sw.js` (modif./nouveaux) | icônes et service worker |

Les tests restent à côté du code (`*.test.ts`, convention du dépôt). Pas de test de composant React (pas d'environnement DOM dans `vitest.config.ts`) : les composants sont vérifiés par `tsc`, `lint`, `build` et un contrôle visuel.

---

### Task 1: Données de session et de jour côté serveur

**Files:**
- Modify: `lib/scoring.ts` (`calculateWindScore` l. 271-292, `sessionSunScore` l. 372-395, `calculateSessionScore` l. 457-524, interfaces l. 38-57)
- Create: `lib/day-details.ts`, `lib/day-details.test.ts`
- Modify: `lib/scoring.test.ts`, `app/api/forecast/route.ts`

**Interfaces:**
- Produces (dans `lib/scoring.ts`) :
  - `export type WeatherCondition = 'sunny' | 'partly_cloudy' | 'cloudy' | 'rainy' | 'stormy'`
  - `export type WindSector = 'Offshore' | 'Onshore' | 'Nord' | 'Sud'`
  - `export function windSector(direction: number): WindSector` (logique extraite telle quelle de `calculateWindScore`, qui l'appelle)
  - `SessionScore` gagne : `windDirection?: number` (0-359, d'où vient le vent), `windScore?: number` (0-10, 1 décimale), `weatherCondition?: WeatherCondition`, `weatherHourly?: { hour: number; condition: WeatherCondition }[]`
  - `DayScores` gagne : `tides?: DayTide[]`, `maxCoef?: number | null`, `sunriseMin?: number`, `sunsetMin?: number`, `tidesReliable?: boolean`
- Produces (dans `lib/day-details.ts`) :
  - `export interface DayTide { minutes: number; height: number; type: 'high' | 'low'; coefficient?: number }` — `minutes` peut être négatif (veille) ou > 1440 (lendemain)
  - `export function minutesOfDay(time: Date, date: string): number` = `Math.round((time - new Date(\`${date}T00:00\`)) / 60000)`
  - `export function buildDayTides(tideEvents: TideEvent[], date: string): DayTide[]` — événements du jour, plus le dernier de la veille et le premier du lendemain s'ils existent, triés
  - `export function maxCoefOf(tideEvents: TideEvent[], date: string): number | null` — plus fort `coefficient` des pleines mers du jour, `null` s'il n'y en a aucun
  - `export function attachDayDetails(scores: Record<string, DayScores>, tideEvents: TideEvent[], sunTimes: SunTimes, tidesReliable: boolean): Record<string, DayScores>` — ajoute `tides`, `maxCoef` (forcé à `null` si `!tidesReliable`), `sunriseMin`, `sunsetMin`, `tidesReliable` ; ne touche pas aux sessions

- [ ] **Step 1: Créer la branche**

Run: `git switch -c refonte-visuelle`
Expected: `Switched to a new branch 'refonte-visuelle'`

- [ ] **Step 2: Écrire les tests qui échouent**

Dans `lib/scoring.test.ts`, `describe('données de session pour l\'affichage')` :
- `it('expose la direction et le score du vent')` : session dont tout le vent vient de 90° à 10 km/h → `windDirection === 90`, `windScore` égal à `calculateWindScore(10, 90).score` arrondi à 1 décimale.
- `it('donne la météo heure par heure du créneau')` : créneau 08h25-11h10, codes horaires 8h `cloudy`, 9h `partly_cloudy`, 10h et 11h `sunny`, 12h `rainy` → `weatherHourly` vaut `[{hour:8,condition:'cloudy'},{hour:9,condition:'partly_cloudy'},{hour:10,condition:'sunny'},{hour:11,condition:'sunny'}]` (12h exclu).
- `it('donne la condition dominante, la même que le libellé')` : même cas → `expect(calculateSunScore(s.weatherCondition!).comment).toBe(s.sunComment)`.
- `it('windSector garde les secteurs')` : `windSector(90)` → `'Offshore'`, `windSector(270)` → `'Onshore'`, `windSector(0)` → `'Nord'`, `windSector(180)` → `'Sud'`.

Dans `lib/day-details.test.ts` (dates locales comme `localToday()` de `scoring.test.ts`) :
- `it('compte les minutes depuis minuit, heure murale')` : `minutesOfDay(new Date('2026-12-02T07:50'), '2026-12-02')` → `470` ; même heure le 2026-12-01 → `470 + 1440`.
- `it('ajoute la dernière marée de la veille et la première du lendemain')` : événements 01/12 20h05 (low), 02/12 01h40 (high), 07h50 (low), 13h55 (high, coef 82), 20h05 (low), 03/12 02h20 (high), 08h30 (low) → `buildDayTides(…, '2026-12-02').map(t => t.minutes)` = `[-235, 100, 470, 835, 1205, 1580]`.
- `it('prend le plus fort coefficient du jour')` : pleines mers 78 et 82 → `82` ; aucune pleine mer avec coefficient → `null`.
- `it('masque le coefficient sur des marées de secours')` : `attachDayDetails(scores, events, sunTimes, false)['2026-12-02'].maxCoef` → `null`, `tidesReliable` → `false`.
- `it('donne lever et coucher en minutes')` : lever 08h25, coucher 17h20 → `sunriseMin 505`, `sunsetMin 1040` ; jour absent de `sunTimes` → champs `undefined`.

- [ ] **Step 3: Vérifier l'échec**

Run: `npx vitest run lib/scoring.test.ts lib/day-details.test.ts`
Expected: FAIL (`windSector` / module `./day-details` introuvables)

- [ ] **Step 4: Implémenter**

`sessionSunScore` renvoie aussi `condition: WeatherCondition` (celle dont le libellé est retenu ; repli : `weather.condition`) et `hourly` (heures `startHour..endHour` incluses, même filtre qu'aujourd'hui). `getSessionAverages` renvoie déjà `windDir`. `calculateSessionScore` remplit les quatre champs. Dans `app/api/forecast/route.ts`, après `calculateAllSessionScores`, appeler `attachDayDetails(scores, tideEvents, sunTimes, tidesSource === 'maree.info')`.

- [ ] **Step 5: Vérifier**

Run: `npx vitest run` puis `npx tsc --noEmit`
Expected: tous les tests PASS, aucune erreur de type.

- [ ] **Step 6: Commit**

```bash
git add lib/scoring.ts lib/scoring.test.ts lib/day-details.ts lib/day-details.test.ts app/api/forecast/route.ts
git commit -m "Prévisions : marées du jour, soleil, vent et météo horaire pour l'affichage"
```

---

### Task 2: Fonctions d'affichage (score, heures, vent)

**Files:**
- Create: `lib/ui/format.ts`, `lib/ui/format.test.ts`, `lib/ui/wind.ts`, `lib/ui/wind.test.ts`
- Modify: `lib/dates.ts`, `lib/dates.test.ts`, `lib/config.ts` (ajout `MONTHS_SHORT_FR`)

**Interfaces:**
- Consumes: `SessionScore` (Task 1)
- Produces:
  - `export type ScoreTone = 'good' | 'mid' | 'bad'` ; `export function scoreTone(score: number): ScoreTone`
  - `export const TONE_COLORS: Record<ScoreTone, string>` = `{ good: '#4ade80', mid: '#facc15', bad: '#f87171' }`
  - `export function formatScore(score: number): string`
  - `export function formatMinutes(minutes: number): string` — `470` → « 07h50 », modulo 1440
  - `export function bestSessionIndex(sessions: SessionScore[]): number` — `-1` si vide ; premier en cas d'égalité
  - `export function waveSubline(s: Pick<SessionScore, 'waveComment' | 'waveEnergy'>): { text: string; alert: boolean }` — `alert` si `waveComment` commence par « Trop » (texte = le commentaire) ; sinon « houle · 10 kW/m » (sans énergie : « houle »)
  - `export function windArrowRotation(fromDeg: number): number` — `((fromDeg + 180) % 360 + 360) % 360`
  - `export function windArrowChar(fromDeg: number): string` — 8 secteurs de 45° centrés sur la direction **vers laquelle** va le vent : N `↑`, NE `↗`, E `→`, SE `↘`, S `↓`, SO `↙`, O `←`, NO `↖`
  - `export function formatDateShortFr(date: string): string` — « jeudi 3 déc. » (jour en minuscules ; mois abrégés : janv., févr., mars, avr., mai, juin, juil., août, sept., oct., nov., déc.)

- [ ] **Step 1: Écrire les tests qui échouent**

- `scoreTone(7)` → `'good'`, `scoreTone(6.9)` → `'mid'`, `scoreTone(5)` → `'mid'`, `scoreTone(4.9)` → `'bad'`.
- `formatScore(8)` → `'8'`, `formatScore(7.4)` → `'7,4'`, `formatScore(10)` → `'10'`.
- `formatMinutes(470)` → `'07h50'`, `formatMinutes(-235)` → `'20h05'`, `formatMinutes(1580)` → `'02h20'`.
- `bestSessionIndex([])` → `-1` ; scores `[6, 8, 8]` → `1`.
- `waveSubline({waveComment:'Trop petit pour la marée haute', waveEnergy: 3})` → `{ text: 'Trop petit pour la marée haute', alert: true }` ; `{waveComment:'Idéal', waveEnergy:10}` → `{ text: 'houle · 10 kW/m', alert: false }` ; énergie absente → `'houle'`.
- Vent (Review Focus 5) : `windArrowRotation(90)` → `270`, `(0)` → `180`, `(359)` → `179`, `(360)` → `180`, `(-90)` → `90` ; `windArrowChar(90)` → `'←'`, `(270)` → `'→'`, `(0)` → `'↓'`, `(359)` → `'↓'`, `(45)` → `'↙'`, `(-90)` → `'→'`.
- `formatDateShortFr('2026-12-03')` → `'jeudi 3 déc.'`.

- [ ] **Step 2: Vérifier l'échec** — Run: `npx vitest run lib/ui lib/dates.test.ts` — Expected: FAIL (modules introuvables)

- [ ] **Step 3: Implémenter** les signatures ci-dessus.

- [ ] **Step 4: Vérifier** — Run: `npx vitest run` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/ui lib/dates.ts lib/dates.test.ts lib/config.ts
git commit -m "Fonctions d'affichage : couleur et format du score, heures, flèche de vent"
```

---

### Task 3: Géométrie de la courbe de marée

**Files:**
- Create: `lib/ui/tide-curve.ts`, `lib/ui/tide-curve.test.ts`

**Interfaces:**
- Consumes: `DayTide` (Task 1), `scoreTone`, `TONE_COLORS`, `formatMinutes` (Task 2)
- Produces:
  - `export function tideWindow(sunriseMin?: number, sunsetMin?: number): { start: number; end: number }` — `start = floor((sunrise − 60)/60)·60`, `end = ceil((sunset + 60)/60)·60` ; sans lever/coucher : `{ start: 360, end: 1320 }`
  - `export function tideHeightAt(minutes: number, tides: DayTide[]): { height: number; extrapolated: boolean } | null`
  - `export interface TideChartInput { tides?: DayTide[]; sunriseMin?: number; sunsetMin?: number; tidesReliable?: boolean; sessions: { startMin: number; endMin: number; score: number }[] }`
  - `export interface TideChartGeometry { width: number; height: number; linePath: string; waterPath: string; dashedPaths: string[]; nights: { x: number; width: number }[]; bands: { x: number; width: number; color: string; label: string; labelX: number }[]; marks: { x: number; y: number; label: string; above: boolean }[]; ticks: { x: number; label: string }[] }`
  - `export function tideChartGeometry(input: TideChartInput, size?: { width: number; height: number }): TideChartGeometry | null` — taille par défaut `300 × 92` (zone de tracé `y` de 12 à 74, graduations sous 74) ; `null` si moins de 2 marées
- Les minutes de début/fin de session viennent de `startStr`/`endStr` (« 08h25 ») : ajouter `export function parseHHhMM(s: string): number` dans ce fichier.

Algorithme non déterminé par les tests, à suivre :
- Entre deux événements successifs A, B : `h(t) = hA + (hB − hA) · (1 − cos(π · (t − tA)/(tB − tA))) / 2`.
- Avant le premier événement E0 (et après le dernier), événement virtuel de type opposé à `E0.minutes − 372` (resp. `+ 372`), hauteur = celle du prochain événement de type opposé connu (sinon `E0.height` ∓ 2) ; les points ainsi tracés sont `extrapolated` et vont dans `dashedPaths`.
- `tidesReliable === false` : tout le tracé dans `dashedPaths`, `linePath` vide, `marks` vide.
- `marks` : une par événement réel dans la fenêtre, « BM 07h50 » ou « PM 13h55 · coef 82 » (coef seulement s'il existe).
- `bands` : une par session, couleur `TONE_COLORS[scoreTone(score)]`, `label = formatScore(score)`.
- `ticks` : toutes les 3 h à partir du premier multiple de 3 h ≥ `start`, libellé « 10h ».
- Échantillonnage : un point toutes les 10 minutes, coordonnées arrondies à 0,1.

- [ ] **Step 1: Écrire les tests qui échouent**

Données : marées du 02/12 de la Task 1 (`[-235 low 1.0, 100 high 4.0, 470 low 1.2, 835 high 4.1 coef 82, 1205 low 1.1, 1580 high 4.0]`), lever 505, coucher 1040.
- `it('cadre la fenêtre sur le jour, une heure de marge')` : `tideWindow(505, 1040)` → `{ start: 420, end: 1140 }` ; `tideWindow()` → `{ start: 360, end: 1320 }` (Review Focus 3).
- `it('passe par les basses et pleines mers')` : `tideHeightAt(470, tides)` → `{ height: 1.2, extrapolated: false }` ; `tideHeightAt(835, …).height` → `4.1` ; à mi-chemin (652,5) → `2.65` (±0,01).
- `it('prolonge en pointillés au-delà des marées connues')` : marées `[470 low 1.2, 835 high 4.1]` → `tideHeightAt(400, …).extrapolated` → `true`.
- `it('annote BM et PM avec le coefficient')` : `marks.map(m => m.label)` → `['BM 07h50', 'PM 13h55 · coef 82']`.
- `it('colore les créneaux selon le score')` : sessions `[{505, 670, 8}, {870, 1040, 6}]` → `bands.map(b => [b.color, b.label])` → `[['#4ade80','8'], ['#facc15','6']]`.
- `it('ombre la nuit')` : `nights.length` → `2`.
- `it('ne montre rien d\'inventé sur des marées de secours')` (Review Focus 2) : `tidesReliable: false` → `marks` vide, `linePath === ''`, `dashedPaths.length > 0`.
- `it('ne dessine rien sans marées')` (Review Focus 1) : `tides` absent ou une seule marée → `null`.
- `parseHHhMM('08h25')` → `505`.

- [ ] **Step 2: Vérifier l'échec** — Run: `npx vitest run lib/ui/tide-curve.test.ts` — Expected: FAIL

- [ ] **Step 3: Implémenter** selon l'algorithme ci-dessus.

- [ ] **Step 4: Vérifier** — Run: `npx vitest run` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/ui/tide-curve.ts lib/ui/tide-curve.test.ts
git commit -m "Courbe de marée : interpolation, prolongement en pointillés, créneaux et nuit"
```

---

### Task 4: Thème, police et composants visuels

**Files:**
- Create: `app/fonts/InterVariable.woff2`, `components/icons.tsx`, `components/ScoreRing.tsx`, `components/ScorePill.tsx`, `components/TideChart.tsx`
- Modify: `tailwind.config.js`, `app/globals.css`, `app/layout.tsx`

**Interfaces:**
- Consumes: Tasks 2 et 3
- Produces (composants, props exactes) :
  - `WeatherIcon({ condition, className }: { condition: WeatherCondition; className?: string })` — soleil jaune `#fde047`, éclaircies (soleil + nuage `#e2e8f0`), couvert `#cbd5e1`, pluie (nuage `#94a3b8` + gouttes `#38bdf8`), orage (nuage + éclair `#fde047`) ; dessins de la maquette `ocean-v3.html` (symboles `sun`, `partly`, `cloud`, `rain`)
  - `WindArrow({ fromDeg, color, className }: { fromDeg: number; color: string; className?: string })` — symbole `arrow` de la maquette, `transform="rotate(windArrowRotation(fromDeg) 16 16)"`, `aria-label` « vent venant de 90° »
  - `WaveIcon`, `PeriodIcon`, `GearIcon`, `RefreshIcon`, `BackIcon` (`{ className?: string }`)
  - `ScoreRing({ score, size = 64 }: { score: number; size?: number })` — anneau `r = 27` sur 64, trait 6, `stroke-dasharray` proportionnel à `score/10`, couleur `TONE_COLORS`, texte `formatScore(score)`
  - `ScorePill({ score }: { score: number })` — pastille arrondie, fond couleur du ton à 19 % d'opacité, texte couleur claire du ton (`#86efac`, `#fde047`, `#fca5a5`)
  - `TideChart(props: TideChartInput)` — rend `tideChartGeometry(props)` ; ne rend rien si `null`
- Tailwind : couleurs `ocean: { 950: '#050d1a', 900: '#0b2540', 700: '#0e7490', accent: '#22d3ee', soft: '#67e8f9', pale: '#a5f3fc' }` ; police `sans: ['var(--font-inter)', 'system-ui', 'sans-serif']`.
- `globals.css` : `body` sur `radial-gradient(120% 50% at 80% 0%, #0e7490 0%, #0b2540 45%, #050d1a 100%)` fixé (`background-attachment: fixed`), couleur `#e6f6ff`, classe `.glass` = `background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); border-radius: 20px; backdrop-filter: blur(8px)`.
- `layout.tsx` : `next/font/local` (`variable: '--font-inter'`, `display: 'swap'`), `themeColor: '#0b2540'` ; le `viewport` garde ses autres réglages.

- [ ] **Step 1: Récupérer la police**

Run: `curl --ssl-no-revoke -L -o app/fonts/InterVariable.woff2 https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.1.0/files/inter-latin-wght-normal.woff2`
Expected: fichier de 40 à 60 Ko commençant par `wOF2` (`head -c 4 app/fonts/InterVariable.woff2`). Si le proxy bloque, s'arrêter et demander à l'utilisateur de déposer le fichier.

- [ ] **Step 2: Écrire les composants, le thème et la police** selon les interfaces.

- [ ] **Step 3: Vérifier** — Run: `npx tsc --noEmit && npm run lint && npx vitest run` — Expected: aucune erreur, tests PASS.

- [ ] **Step 4: Commit**

```bash
git add app/fonts components/icons.tsx components/ScoreRing.tsx components/ScorePill.tsx components/TideChart.tsx tailwind.config.js app/globals.css app/layout.tsx
git commit -m "Thème Océan profond : police Inter, icônes SVG, jauge de score, courbe de marée"
```

---

### Task 5: Écran d'accueil et page Paramètres

**Files:**
- Rewrite: `components/SessionCard.tsx`, `components/DaySection.tsx`
- Delete: `components/ScoreStars.tsx`
- Modify: `app/page.tsx`, `app/settings/page.tsx`

**Interfaces:**
- Consumes: Tasks 1 à 4
- Produces:
  - `SessionCard({ session, expanded, onToggle }: { session: SessionScore; expanded: boolean; onToggle: () => void })` — bouton accessible (`aria-expanded`)
  - `DaySection({ day, label }: { day: DayScores; label?: string })` — état local : ensemble des index dépliés, initialisé à `{bestSessionIndex(day.sessions)}`

Contenu, d'après `ocean-v3.html` :
- En-tête de jour : `day.dateFormatted`, pastille `label` (« Aujourd'hui », « Demain », « J+2 »), à droite « coef 82 » si `maxCoef` est un nombre (orangé ≥ 90).
- `TideChart` avec les sessions du jour (`parseHHhMM(startStr/endStr)`).
- Carte dépliée : `ScoreRing`, type (« ↗ Marée montante », « ↘ Descendante », « Marée haute ») et horaire « 08h25 – 11h10 » ; quatre cases `glass` : houle (`waveAvg` « 1,4 m » + `waveSubline`, en `#fca5a5` si `alert`), période (« 11 s » + `periodComment`), vent (`WindArrow` coloré `TONE_COLORS[scoreTone(windScore)]`, « 8 km/h » ou « Calme » sous 5 km/h, sous-ligne « offshore · E » = `windSector` en minuscules + point cardinal), météo (`WeatherIcon` + `sunComment`) ; rangée horaire `weatherHourly` (« 8h » + icône). Chaque élément dont la donnée manque est omis (Review Focus 1). Textes sans retour à la ligne (`whitespace-nowrap`).
- Carte repliée : type, horaire, mini `WindArrow` + vitesse, `WeatherIcon`, `ScorePill`.
- `page.tsx` : en-tête « Capbreton » / « PRÉVISIONS SURF » + `GearIcon` ; bandeau « Meilleure session demain » sur une ligne fine (horaire + `ScorePill`) ; bouton Actualiser avec `RefreshIcon` ; bandeaux hors ligne et marées de secours restylés sans emoji ; pied de page conservé.
- `settings/page.tsx` : mêmes cartes `glass`, couleurs `ocean`, `BackIcon`, interrupteurs et curseurs en `ocean-accent` ; aucune modification de logique.

- [ ] **Step 1: Écrire les composants et pages.**

- [ ] **Step 2: Vérifier la compilation** — Run: `npx tsc --noEmit && npm run lint && npm run build` — Expected: build réussi, aucune référence restante à `ScoreStars` (`grep -r ScoreStars app components` vide).

- [ ] **Step 3: Contrôle visuel en local**

Lancer `node node_modules/next/dist/bin/next start -p 3123` en arrière-plan (port libre vérifié par `netstat -ano | grep 3123`), puis Chrome headless avec profil jetable : `--window-size=390,1600 --screenshot` sur `http://localhost:3123/` et `/settings`. Comparer à `ocean-v3.html`.
Expected: courbe, flèches, icônes météo et coefficient visibles ; aucune erreur dans la sortie du serveur.

- [ ] **Step 4: Contrôle hors ligne d'avant la refonte (Review Focus 1)**

Avec Claude in Chrome (ou un script Chrome headless) sur `http://localhost:3123/` : une fois la page chargée (elle vient d'enregistrer la prévision fraîche), remplacer `localStorage['surf-last-forecast']` par une prévision au format ancien (sans les nouveaux champs), arrêter le serveur, puis toucher « Actualiser ».
Expected: les cartes s'affichent avec score, horaire, houle, période, sans courbe, flèche ni météo horaire, et aucune erreur dans la console.

- [ ] **Step 5: Commit**

```bash
git add components app/page.tsx app/settings/page.tsx
git rm components/ScoreStars.tsx
git commit -m "Écran d'accueil et Paramètres au thème Océan profond"
```

---

### Task 6: Image de notification

**Files:**
- Create: `lib/notification-image.ts`, `lib/notification-image.test.ts`, `app/api/notification-image/route.tsx`

**Interfaces:**
- Consumes: `tideChartGeometry`, `formatScore`, `TONE_COLORS`, `scoreTone`, `windArrowRotation`, `formatMinutes` (Tasks 2-3) ; `DayTide`, `WeatherCondition`
- Produces:
  - `export interface NotificationImageData { date: string; score: number; type: string; start: string; end: string; wave: number; period: number; wind: number; windDir: number; windScore: number; weather: WeatherCondition; coef: number | null; tides: DayTide[]; sunriseMin?: number; sunsetMin?: number }`
  - `export function buildNotificationImageUrl(baseUrl: string, data: NotificationImageData): string` — chemin `/api/notification-image`, paramètres courts : `d s ty a b h p w wd ws c k tr sr ss` ; `tr` = marées `minutes,hauteur,H|L[,coef]` séparées par `;` ; `k` absent si `coef === null`
  - `export function parseNotificationImageParams(params: URLSearchParams): NotificationImageData | null` — `null` si un champ obligatoire manque ou n'est pas numérique, si `c` n'est pas une `WeatherCondition`, ou si `d` ne respecte pas `AAAA-MM-JJ`
  - `export function notificationImageBaseUrl(env: Record<string, string | undefined>): string | null` — `env.APP_URL` (sans `/` final) sinon `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`, sinon `null` ; **jamais** `VERCEL_URL`
- Route `GET` : `parseNotificationImageParams` → `null` ⇒ réponse 400 texte ; sinon `new ImageResponse(<…/>, { width: 720, height: 360, headers: { 'Cache-Control': 'public, max-age=604800, immutable' } })`. Contenu : fond dégradé du thème, à gauche anneau de score + « Demain · jeudi 3 déc. » + type + horaire, à droite houle / période / vent (flèche) / météo, en bas la courbe de marée (géométrie `tideChartGeometry` en `720 × 150`, rendue en `<img src="data:image/svg+xml;utf8,…">` construite à partir des chemins). Police : celle par défaut de `ImageResponse`.

- [ ] **Step 1: Écrire les tests qui échouent**

- `it('aller-retour des paramètres')` : `parseNotificationImageParams(new URL(buildNotificationImageUrl('https://x.app', data)).searchParams)` → `toEqual(data)` (avec coef 82 puis `coef: null`).
- `it('refuse des paramètres invalides')` (Review Focus 4) : sans `s` → `null` ; `c=neige` → `null` ; `s=abc` → `null` ; `d=02/12/2026` → `null`.
- `it('vise le domaine de production')` : `{ APP_URL: 'https://surf.example/' }` → `'https://surf.example'` ; `{ VERCEL_PROJECT_PRODUCTION_URL: 'surf.vercel.app', VERCEL_URL: 'surf-abc.vercel.app' }` → `'https://surf.vercel.app'` ; `{ VERCEL_URL: 'surf-abc.vercel.app' }` → `null`.

- [ ] **Step 2: Vérifier l'échec** — Run: `npx vitest run lib/notification-image.test.ts` — Expected: FAIL

- [ ] **Step 3: Implémenter** `lib/notification-image.ts` puis la route.

- [ ] **Step 4: Vérifier**

Run: `npx vitest run && npm run build`, puis serveur local et Chrome headless `--screenshot` sur une URL produite par `buildNotificationImageUrl('http://localhost:3123', …)` avec les données de la maquette ; et `curl -s -o /dev/null -w "%{http_code}" "http://localhost:3123/api/notification-image?s=abc"`.
Expected: tests PASS ; PNG 720 × 360 lisible conforme au style ; `400` pour l'URL invalide.

- [ ] **Step 5: Commit**

```bash
git add lib/notification-image.ts lib/notification-image.test.ts app/api/notification-image
git commit -m "Image de notification Android générée par next/og"
```

---

### Task 7: Textes de notification, icônes PNG, service worker

**Files:**
- Modify: `lib/notifications.ts`, `lib/notifications.test.ts`, `app/api/cron/route.ts`, `public/sw.js`, `public/manifest.json`, `app/layout.tsx`, `.env.example`, `README.md`
- Create: `public/icons/icon.svg`, `public/icons/icon-maskable.svg`, `public/icons/badge.svg`, `scripts/generate-icons.mjs`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `public/icons/badge-96.png`
- Delete: `public/icons/icon-192.svg`, `public/icons/icon-512.svg`

**Interfaces:**
- Consumes: `SessionScore` (Task 1), `formatScore`, `windArrowChar`, `formatDateShortFr` (Task 2), `windSector` (Task 1), `buildNotificationImageUrl`, `notificationImageBaseUrl`, `NotificationImageData` (Task 6), `buildDayTides`, `maxCoefOf`, `minutesOfDay` (Task 1)
- Produces:
  - `NotificationPayload` gagne `image?: string`
  - `export function formatSurfNotification(session: SessionScore, opts: { maxCoef: number | null; imageUrl?: string }): NotificationPayload`
  - `formatStormNotification(storm: StormDay): NotificationPayload` (signature inchangée)
  - `planNotifications({ storm, bestSession, tidesReliable, maxCoef, imageUrl }: { …existant; maxCoef: number | null; imageUrl?: string })`
  - Icônes : `icon` = `/icons/icon-192.png`, `badge` = `/icons/badge-96.png`

Textes exacts :
- Surf, titre : `Demain ${startStr} · ${formatScore(score)}/10 — ${qualif}` avec `qualif` = « belle session » (≥ 7), « session correcte » (≥ 5), « petite session » (< 5).
- Surf, corps : `${vague} m · ${période} s · ${vent} · ${météo}${coef}` — vague et période à la française (« 1,4 », « 11 ») ; `vent` = « calme » sous 5 km/h, sinon `${windArrowChar(dir)} ${windSector(dir) en minuscules} ${Math.round(windAvg)} km/h` ; `météo` = ☀️ ⛅ ☁️ 🌧️ ⛈️ selon `weatherCondition` (omise si absente) ; `coef` = ` · coef 82` si connu.
- Tempête, titre : `⚠️ Alerte tempête · ${formatDateShortFr(storm.date)}` ; corps : `Mer ${waveMax à 1 décimale, virgule} m · vent ${round(windMax)} km/h, rafales ${round(gustMax)} · coef ${maxCoef}` ou `· coef inconnu`. `requireInteraction: true` conservé.
- Cron : pour chaque abonné, `imageUrl` = `buildNotificationImageUrl(base, …)` si `notificationImageBaseUrl(process.env)` n'est pas `null`, sinon `undefined` ; `maxCoef = tidesReliable ? maxCoefOf(tideEvents, tomorrowStr) : null`.
- `sw.js` : `CACHE_NAME = 'surf-capbreton-v2'`, `urlsToCache` avec les PNG ; `options.image = data.image` s'il existe ; action « Fermer » supprimée (action « Voir les prévisions » gardée) ; valeurs par défaut sur les PNG.
- Icône : style A (dégradé `#0e7490` → `#050d1a`, vague `#67e8f9` de la maquette) ; maskable avec la vague dans la zone sûre (80 % central) ; badge : vague blanche pleine sur fond transparent.
- `manifest.json` : `background_color` / `theme_color` `#0b2540`, icônes PNG 192 et 512 (`any`) et maskable 512 (`maskable`).
- `layout.tsx` : `apple-touch-icon` → `/icons/icon-192.png` (existe désormais).
- `.env.example` et `README.md` : variable `APP_URL` (facultative, domaine public de production).

- [ ] **Step 1: Mettre à jour les tests (échec attendu)**

Remplacer les assertions de `formatStormNotification` : titre `'⚠️ Alerte tempête · mardi 1 déc.'`, corps contient `'Mer 3,5 m'`, `'vent 35 km/h, rafales 72'`, `'coef 95'` / `'coef inconnu'`. Ajouter :
- `it('formate la session de demain')` : session 08h25, score 8, 1,4 m, 11 s, vent 8 km/h de 90°, `partly_cloudy`, coef 82 → titre `'Demain 08h25 · 8/10 — belle session'`, corps `'1,4 m · 11 s · ← offshore 8 km/h · ⛅ · coef 82'`.
- `it('reste lisible sans les nouveaux champs')` : sans `windDirection` ni `weatherCondition`, coef `null` → corps `'1,4 m · 11 s · Offshore 8km/h'` (repli : `windComment` tel quel).
- `it('joint l\'image seulement si une URL est fournie')` (Review Focus 4) : `image` égal à l'URL donnée ; absent sinon.
- `it('affiche les nouvelles icônes')` : `icon === '/icons/icon-192.png'`, `badge === '/icons/badge-96.png'`.

- [ ] **Step 2: Vérifier l'échec** — Run: `npx vitest run lib/notifications.test.ts` — Expected: FAIL

- [ ] **Step 3: Implémenter** `lib/notifications.ts` et le branchement dans `app/api/cron/route.ts`.

- [ ] **Step 4: Icônes**

Écrire les trois SVG, puis `scripts/generate-icons.mjs` (Node, sans dépendance) : pour chaque PNG, lancer Chrome headless avec un `--user-data-dir` jetable (`os.tmpdir()`), `--screenshot=<png> --window-size=<n>,<n> --default-background-color=00000000 --hide-scrollbars`, sur une page HTML temporaire affichant le SVG à `<n>` px. Run: `node scripts/generate-icons.mjs`
Expected: quatre PNG aux bonnes dimensions (vérifier avec le Read de chaque image) ; le badge est transparent autour de la vague.

- [ ] **Step 5: Service worker, manifeste, layout, doc** selon les décisions ci-dessus ; supprimer les anciens SVG (`grep -rn "icon-192.svg\|icon-512.svg" app public lib` vide).

- [ ] **Step 6: Vérifier** — Run: `npx vitest run && npx tsc --noEmit && npm run lint && npm run build` — Expected: tout passe.

- [ ] **Step 7: Commit**

```bash
git add lib/notifications.ts lib/notifications.test.ts app/api/cron/route.ts public scripts app/layout.tsx .env.example README.md
git commit -m "Notifications : nouveaux textes, image, icônes PNG et badge monochrome"
```

---

### Task 8: Vérification d'ensemble et livraison

- [ ] **Step 1:** Run: `npx vitest run && npx tsc --noEmit && npm run lint && npm run build` — Expected: tout passe.
- [ ] **Step 2:** Captures locales finales (accueil, paramètres, image de notification) montrées à l'utilisateur.
- [ ] **Step 3:** Demander à l'utilisateur l'accord pour fusionner `refonte-visuelle` dans `main` et pousser (= mise en production) ; le cas échéant, lui proposer de poser `APP_URL` dans Vercel s'il utilise un domaine personnalisé.
- [ ] **Step 4:** Après mise en prod : statut Vercel via l'API GitHub publique (`repos/Deluixes/pwa_surf_conditions/commits/<sha>/status`), puis l'utilisateur vérifie sur son téléphone l'écran et, au prochain cron (13 h UTC), la notification avec image.
