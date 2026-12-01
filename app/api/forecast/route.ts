import { NextRequest, NextResponse } from 'next/server';
import { getAllForecastData } from '@/lib/data-fetcher';
import {
  generateSessions,
  calculateAllSessionScores,
  getBestSessionFor,
} from '@/lib/scoring';
import { sanitizePrefs } from '@/lib/preferences';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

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
  try {
    const days = 4; // Aujourd'hui + 3 prochains jours
    const prefs = readPrefs(request);

    // Récupérer toutes les données
    const { waveData, windData, weatherData, sunTimes, tideEvents } =
      await getAllForecastData(days);

    // Générer les sessions
    const sessions = generateSessions(tideEvents, sunTimes);

    // Calculer les scores avec les poids de l'utilisateur
    const scores = calculateAllSessionScores(
      sessions,
      waveData,
      windData,
      weatherData,
      tideEvents,
      prefs.weights
    );

    // Meilleure session de demain parmi celles qui respectent ses critères
    // (le score minimum ne vaut que pour les alertes)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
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
