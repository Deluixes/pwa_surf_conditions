import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import { getAllForecastData } from '@/lib/data-fetcher';
import {
  generateSessions,
  calculateAllSessionScores,
  getBestSession,
} from '@/lib/scoring';
import {
  sendPushNotification,
  formatSurfNotification,
  type PushSubscription,
} from '@/lib/notifications';

// Protéger l'endpoint avec un secret
const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(request: NextRequest) {
  // Vérifier l'autorisation
  const authHeader = request.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  try {
    console.log('Cron: Début envoi notifications...');

    // Récupérer les prévisions
    const { waveData, windData, weatherData, sunTimes, tideEvents } =
      await getAllForecastData(4);

    const sessions = generateSessions(tideEvents, sunTimes);
    const scores = calculateAllSessionScores(
      sessions,
      waveData,
      windData,
      weatherData,
      tideEvents
    );

    // Meilleure session de demain
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    const tomorrowSessions = scores[tomorrowStr]?.sessions || [];
    const bestTomorrow = getBestSession(tomorrowSessions);

    // Préparer la notification
    const notification = formatSurfNotification(bestTomorrow);

    // Récupérer toutes les subscriptions
    const subscriptionKeys = await kv.smembers('push:subscriptions');
    console.log(`Cron: ${subscriptionKeys.length} subscriptions trouvées`);

    let success = 0;
    let failed = 0;
    const expiredKeys: string[] = [];

    // Envoyer à chaque subscription
    for (const key of subscriptionKeys) {
      const subscription = await kv.get<PushSubscription>(key as string);

      if (!subscription) {
        expiredKeys.push(key as string);
        continue;
      }

      const sent = await sendPushNotification(subscription, notification);
      if (sent) {
        success++;
      } else {
        failed++;
        expiredKeys.push(key as string);
      }
    }

    // Nettoyer les subscriptions expirées
    if (expiredKeys.length > 0) {
      for (const key of expiredKeys) {
        await kv.del(key);
        await kv.srem('push:subscriptions', key);
      }
      console.log(`Cron: ${expiredKeys.length} subscriptions expirées supprimées`);
    }

    console.log(`Cron: Terminé - ${success} succès, ${failed} échecs`);

    return NextResponse.json({
      success: true,
      stats: {
        total: subscriptionKeys.length,
        sent: success,
        failed,
        cleaned: expiredKeys.length,
      },
      bestSession: bestTomorrow
        ? {
            time: `${bestTomorrow.startStr}-${bestTomorrow.endStr}`,
            score: bestTomorrow.globalScore,
          }
        : null,
    });
  } catch (error) {
    console.error('Cron: Erreur', error);
    return NextResponse.json(
      { error: 'Erreur lors de l\'envoi des notifications' },
      { status: 500 }
    );
  }
}