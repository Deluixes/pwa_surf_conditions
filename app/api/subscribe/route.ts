import { NextRequest, NextResponse } from 'next/server';
import { redis, isRedisConfigured } from '@/lib/redis';
import { sanitizePrefs } from '@/lib/preferences';
import {
  subscriptionKey,
  validateSubscription,
  parseStoredRecord,
  SUBSCRIPTIONS_SET,
  type StoredRecord,
} from '@/lib/push-subscriptions';

// Corps attendu : { subscription, prefs }. L'ancien format (abonnement brut) reste accepté.
export async function POST(request: NextRequest) {
  if (!isRedisConfigured()) {
    return NextResponse.json(
      { error: 'Service de stockage non configuré' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const rawSubscription = body?.subscription ?? body;
    const subscription = validateSubscription(rawSubscription);

    if (!subscription) {
      return NextResponse.json(
        { error: 'Subscription invalide' },
        { status: 400 }
      );
    }

    // Renouvellement par le service worker : il n'envoie pas de préférences,
    // on reprend celles de l'ancien abonnement, qu'on retire
    let rawPrefs: unknown = body?.prefs;
    const oldEndpoint = body?.oldEndpoint;
    if (typeof oldEndpoint === 'string' && oldEndpoint !== subscription.endpoint) {
      const oldKey = subscriptionKey(oldEndpoint);
      const old = parseStoredRecord(await redis.get(oldKey));
      if (rawPrefs === undefined && old) rawPrefs = old.prefs;
      await redis.del(oldKey);
      await redis.srem(SUBSCRIPTIONS_SET, oldKey);
    }

    const record: StoredRecord = {
      subscription,
      prefs: sanitizePrefs(rawPrefs),
    };
    const key = subscriptionKey(subscription.endpoint);

    // Pas d'expiration : un abonnement mort est retiré par le cron (404/410),
    // et le client renvoie le sien à chaque ouverture de l'appli.
    await redis.set(key, record);
    await redis.sadd(SUBSCRIPTIONS_SET, key);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[subscribe] POST :', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}

// Supprimer une subscription
export async function DELETE(request: NextRequest) {
  if (!isRedisConfigured()) {
    return NextResponse.json(
      { error: 'Service de stockage non configuré' },
      { status: 503 }
    );
  }

  try {
    const { endpoint } = await request.json();

    if (typeof endpoint !== 'string' || !endpoint) {
      return NextResponse.json(
        { error: 'Endpoint manquant' },
        { status: 400 }
      );
    }

    const key = subscriptionKey(endpoint);

    await redis.del(key);
    await redis.srem(SUBSCRIPTIONS_SET, key);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[subscribe] DELETE :', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
