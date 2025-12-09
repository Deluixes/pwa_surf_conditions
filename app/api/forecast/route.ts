import { NextResponse } from 'next/server';
import { getAllForecastData } from '@/lib/data-fetcher';
import {
  generateSessions,
  calculateAllSessionScores,
  getBestSession,
} from '@/lib/scoring';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const days = 4; // Aujourd'hui + 3 prochains jours

    // Récupérer toutes les données
    const { waveData, windData, weatherData, sunTimes, tideEvents } =
      await getAllForecastData(days);

    // Générer les sessions
    const sessions = generateSessions(tideEvents, sunTimes);

    // Calculer les scores
    const scores = calculateAllSessionScores(
      sessions,
      waveData,
      windData,
      weatherData,
      tideEvents
    );

    // Trouver la meilleure session de demain
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    const tomorrowSessions = scores[tomorrowStr]?.sessions || [];
    const bestTomorrow = getBestSession(tomorrowSessions);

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