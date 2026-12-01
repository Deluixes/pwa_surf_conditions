import { NextRequest, NextResponse } from 'next/server';
import { redis, isRedisConfigured } from '@/lib/redis';
import { getAllForecastData } from '@/lib/data-fetcher';
import {
  generateSessions,
  calculateAllSessionScores,
  getBestSessionFor,
  type DayScores,
} from '@/lib/scoring';
import { sendPushNotification, planNotifications } from '@/lib/notifications';
import { detectStorm } from '@/lib/storm';
import { isCronAuthorized } from '@/lib/cron-auth';
import { parseStoredRecord, SUBSCRIPTIONS_SET, type StoredRecord } from '@/lib/push-subscriptions';
import type { ScoringWeights } from '@/lib/preferences';
import { parisDate, addDays } from '@/lib/dates';
import { buildDayTides, maxCoefOf, minutesOfDay } from '@/lib/day-details';
import { buildNotificationImageUrl, imageDataFor, notificationImageBaseUrl } from '@/lib/notification-image';

// Le cron lit des données fraîches, sans passer par le cache des appels externes
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Sans CRON_SECRET configuré, l'endpoint est fermé
  if (!isCronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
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
    const { waveData, windData, weatherData, sunTimes, tideEvents, tidesSource } =
      await getAllForecastData(4);

    // Marées de secours : sessions fictives (pas de notification surf) et
    // coefficient inconnu (l'alerte tempête ne tient qu'aux vagues et au vent)
    const tidesReliable = tidesSource === 'maree.info';
    if (!tidesReliable) {
      console.error('[cron] Marées de secours : notifications surf suspendues, coefficient inconnu');
    }

    const sessions = generateSessions(tideEvents, sunTimes);

    // Scores par jeu de poids (calculés une fois par jeu distinct)
    const scoresCache = new Map<string, Record<string, DayScores>>();
    const scoresFor = (weights: ScoringWeights) => {
      const cacheKey = JSON.stringify(weights);
      let scores = scoresCache.get(cacheKey);
      if (!scores) {
        scores = calculateAllSessionScores(sessions, waveData, windData, weatherData, tideEvents, weights);
        scoresCache.set(cacheKey, scores);
      }
      return scores;
    };

    const tomorrowStr = addDays(parisDate(), 1);

    // Alerte tempête : mer, vent (ou rafales) et coefficient au-dessus des seuils le même jour.
    // Envoyée à tous les abonnés, quelles que soient leurs préférences.
    const storm = detectStorm(waveData, windData, tideEvents);

    // Lire tous les abonnements en un appel
    const keys = (await redis.smembers(SUBSCRIPTIONS_SET)) as string[];
    const raws = keys.length > 0 ? await redis.mget<unknown[]>(...keys) : [];

    const deadKeys: string[] = [];
    const entries: { key: string; record: StoredRecord; legacy: boolean }[] = [];
    keys.forEach((key, i) => {
      const parsed = parseStoredRecord(raws[i]);
      if (!parsed) {
        deadKeys.push(key); // Expiré (ancien TTL) ou illisible
        return;
      }
      entries.push({ key, record: parsed, legacy: parsed.legacy });
    });

    // Un même navigateur peut exister sous l'ancienne clé et sous la nouvelle :
    // on garde la nouvelle (elle porte les préférences) et on supprime l'ancienne.
    entries.sort((a, b) => Number(a.legacy) - Number(b.legacy));
    const seen = new Set<string>();
    const targets = entries.filter(({ key, record }) => {
      if (seen.has(record.subscription.endpoint)) {
        deadKeys.push(key);
        return false;
      }
      seen.add(record.subscription.endpoint);
      return true;
    });

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    // Données du jour de demain pour le texte (coefficient) et l'image des notifications.
    // Image servie par le domaine de production ; sans lui, notification sans image.
    const imageBase = notificationImageBaseUrl(process.env);
    const tomorrowSun = sunTimes[tomorrowStr];
    const tomorrowDay = {
      date: tomorrowStr,
      tides: buildDayTides(tideEvents, tomorrowStr),
      maxCoef: tidesReliable ? maxCoefOf(tideEvents, tomorrowStr) : null,
      ...(tomorrowSun
        ? { sunriseMin: minutesOfDay(tomorrowSun.sunrise, tomorrowStr), sunsetMin: minutesOfDay(tomorrowSun.sunset, tomorrowStr) }
        : {}),
    };

    await Promise.all(
      targets.map(async ({ key, record }) => {
        const tomorrowSessions = scoresFor(record.prefs.weights)[tomorrowStr]?.sessions || [];
        const best = getBestSessionFor(tomorrowSessions, record.prefs);
        const imageData = best && imageBase ? imageDataFor(best, tomorrowDay) : null;
        const notifications = planNotifications({
          storm,
          bestSession: best,
          tidesReliable,
          maxCoef: tomorrowDay.maxCoef,
          imageUrl: imageData && imageBase ? buildNotificationImageUrl(imageBase, imageData) : undefined,
        });

        if (notifications.length === 0) {
          skipped++; // Rien à signaler à cet abonné
          return;
        }

        for (const notification of notifications) {
          const result = await sendPushNotification(record.subscription, notification);
          if (result.success) {
            sent++;
          } else {
            failed++;
            if (result.expired) {
              deadKeys.push(key);
              break; // Abonnement mort : inutile d'envoyer la suite
            }
          }
        }
      })
    );

    // Nettoyer les abonnements morts, expirés ou en double
    for (const key of deadKeys) {
      await redis.del(key);
      await redis.srem(SUBSCRIPTIONS_SET, key);
    }

    return NextResponse.json({
      success: true,
      stats: {
        total: keys.length,
        sent,
        failed,
        skipped,
        cleaned: deadKeys.length,
      },
      tidesSource,
      storm: storm
        ? {
            date: storm.date,
            waveMax: storm.waveMax,
            windMax: storm.windMax,
            gustMax: storm.gustMax,
            maxCoef: storm.maxCoef,
          }
        : null,
    });
  } catch (error) {
    console.error('[cron] Erreur :', error);
    return NextResponse.json(
      { error: 'Erreur lors de l\'envoi des notifications' },
      { status: 500 }
    );
  }
}
