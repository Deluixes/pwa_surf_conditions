import { NextRequest, NextResponse } from 'next/server';
import { redis, isRedisConfigured } from '@/lib/redis';
import { getAllForecastData } from '@/lib/data-fetcher';
import {
  generateSessions,
  calculateAllSessionScores,
  getBestSession,
} from '@/lib/scoring';
import {
  sendPushNotification,
  formatSurfNotification,
  formatStormNotification,
  type NotificationPayload,
  type PushSubscription,
} from '@/lib/notifications';
import { detectStorm } from '@/lib/storm';

// Protéger l'endpoint avec un secret
const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(request: NextRequest) {
  // Vérifier l'autorisation
  const authHeader = request.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  if (!isRedisConfigured()) {
    return NextResponse.json(
      { error: 'Service de stockage non configuré' },
      { status: 503 }
    );
  }

  try {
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

    // Alerte tempête : vagues, vent et coefficient au-dessus des seuils le même jour
    const storm = detectStorm(waveData, windData, tideEvents);

    // Notifications à envoyer : l'alerte tempête d'abord, puis le surf du jour
    const notifications: NotificationPayload[] = [];
    if (storm) {
      notifications.push(formatStormNotification(storm));
    }
    notifications.push(formatSurfNotification(bestTomorrow));

    // Récupérer toutes les subscriptions
    const subscriptionKeys = await redis.smembers('push:subscriptions');

    let success = 0;
    let failed = 0;
    const expiredKeys: string[] = [];

    // Envoyer à chaque subscription
    for (const key of subscriptionKeys) {
      const subscription = await redis.get<PushSubscription>(key as string);

      if (!subscription) {
        expiredKeys.push(key as string);
        continue;
      }

      for (const notification of notifications) {
        const result = await sendPushNotification(subscription, notification);
        if (result.success) {
          success++;
        } else {
          failed++;
          if (result.expired) {
            expiredKeys.push(key as string);
            break; // Subscription morte : inutile d'envoyer la suite
          }
        }
      }
    }

    // Nettoyer les subscriptions expirées
    if (expiredKeys.length > 0) {
      for (const key of expiredKeys) {
        await redis.del(key);
        await redis.srem('push:subscriptions', key);
      }
    }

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
      storm: storm
        ? {
            date: storm.date,
            waveMax: storm.waveMax,
            windMax: storm.windMax,
            maxCoef: storm.maxCoef,
          }
        : null,
    });
  } catch {
    return NextResponse.json(
      { error: 'Erreur lors de l\'envoi des notifications' },
      { status: 500 }
    );
  }
}
