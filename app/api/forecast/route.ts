import { NextRequest, NextResponse } from 'next/server';
import { getAllForecastData } from '@/lib/data-fetcher';
import {
  generateSessions,
  calculateAllSessionScores,
  getBestSessionFor,
} from '@/lib/scoring';
import { sanitizePrefs } from '@/lib/preferences';
import { attachDayDetails } from '@/lib/day-details';
import { parisDate, addDays } from '@/lib/dates';

// Route dynamique (elle lit la requête) ; les appels externes sont mis en cache
// dans data-fetcher (pas de force-dynamic : il désactiverait ce cache).

// Lit les préférences passées en JSON dans ?prefs=… (valeurs par défaut sinon)
function readPrefs(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('prefs');
  if (!raw) return sanitizePrefs(undefined);
  try {
    return sanitizePrefs(JSON.parse(raw));
  } catch {
    return sanitizePrefs(undefined);
  }
}

export async function GET(request: NextRequest) {
  // Hors du try : la lecture de la requête signale à Next.js que la route est
  // dynamique, ce signal ne doit pas être attrapé
  const prefs = readPrefs(request);

  try {
    const days = 4; // Aujourd'hui + 3 prochains jours

    // Récupérer toutes les données
    const { waveData, windData, weatherData, sunTimes, tideEvents, tidesSource } =
      await getAllForecastData(days);

    // Générer les sessions
    const sessions = generateSessions(tideEvents, sunTimes);

    // Scores avec les poids de l'utilisateur, plus les données d'affichage du jour
    // (marées, coefficient, lever et coucher du soleil)
    const scores = attachDayDetails(
      calculateAllSessionScores(sessions, waveData, windData, weatherData, tideEvents, prefs.weights),
      tideEvents,
      sunTimes,
      tidesSource === 'maree.info'
    );

    // Meilleure session de demain parmi celles qui respectent ses critères
    // (le score minimum ne vaut que pour les alertes)
    const tomorrowStr = addDays(parisDate(), 1);
    const tomorrowSessions = scores[tomorrowStr]?.sessions || [];
    const { preferredSessions, minWaveHeight, maxWindSpeed } = prefs;
    const bestTomorrow = getBestSessionFor(tomorrowSessions, {
      preferredSessions,
      minWaveHeight,
      maxWindSpeed,
    });

    return NextResponse.json({
      scores,
      bestTomorrow,
      tidesSource, // 'fallback' : marées types, sessions non fiables
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Erreur API forecast:', error);
    return NextResponse.json(
      { error: 'Erreur lors du chargement des prévisions' },
      { status: 500 }
    );
  }
}
